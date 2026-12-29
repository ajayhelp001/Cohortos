import { Body, ConflictException, Controller, ForbiddenException, Get, HttpCode, NotFoundException, Param, Patch, Post, Req, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { Auth, auth, db, totpFailed, totpLocked } from './access';
import { approvedOrigin, passwordHash, reserveLogin, authDigest } from './security';
import { decryptMailSecret, enqueueMail, encryptMailSecret, mailReady } from './mail-outbox';
import { matchingTotpStep, readTotpSecret, storedTotp } from './totp-security';
import { parse } from './controller-utils';

const email = z.string().trim().email().max(180).transform(v => v.toLowerCase());
const mobile = z.string().trim().regex(/^(?:\+91)?[6-9]\d{9}$/).transform(v => v.slice(-10));
const pan = z.string().trim().toUpperCase().regex(/^[A-Z]{5}[0-9]{4}[A-Z]$/);
const person = z.string().trim().min(2).max(120);
const partnerFields = z.strictObject({
  name: person,
  email,
  mobile,
  pan,
  payoutName: person,
  bankAccount: z.string().trim().regex(/^[0-9]{9,18}$/),
  ifsc: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/),
  upi: z.string().trim().max(100).optional().default(''),
});
const tokenHash = (value: string) => createHash('sha256').update(value).digest('hex');
const code = () => 'REF-' + randomBytes(5).toString('hex').toUpperCase();
function owner(actor: Auth) { if (actor.role !== 'PLATFORM') throw new ForbiddenException(); }
function createText(name: string, code: string, raw: string) {
  return `${name}, your CohortOS partner account (${code}) is ready. Open this one-time setup link within 48 hours: ${process.env.APP_ORIGIN}/referral?setup=${raw}. Choose a password, then enroll an authenticator app before signing in. This invitation does not ask for an OTP or payment.`;
}

@Controller()
export class PartnersController {
  @Post('partner-password-reset/start')
  @HttpCode(200)
  async startPasswordReset(@Req() req: Request, @Body() body: unknown) {
    const { email: address } = parse(z.strictObject({ email }), body);
    await reserveLogin(db, req.ip || 'local', 'partner-password-reset:' + address, true);
    const delivery = process.env.NODE_ENV === 'production' ? (await mailReady(db) ? 'QUEUED' : 'UNAVAILABLE') : 'LOCAL_PREVIEW';
    const partner = await db.partnerAccount.findFirst({ where: { active: true, user: { email: address, pending: false } }, include: { user: true } });
    if (partner && delivery !== 'UNAVAILABLE') {
      const raw = randomBytes(32).toString('hex');
      const originValue = process.env.APP_ORIGIN || (process.env.NODE_ENV === 'production' ? '' : 'http://localhost:3000');
      if (originValue) {
        const origin = approvedOrigin(originValue, process.env.NODE_ENV === 'production');
        await db.$transaction(async tx => {
          await tx.$queryRaw`SELECT id FROM PartnerAccount WHERE id=${partner.id} AND active=TRUE FOR UPDATE`;
          const current = await tx.partnerAccount.findUnique({ where: { id: partner.id }, include: { user: true } });
          if (!current?.active || current.user.pending || current.user.email !== address) return;
          await tx.partnerSetup.updateMany({ where: { partnerId: current.id, purpose: 'PASSWORD_RESET', consumedAt: null }, data: { consumedAt: new Date() } });
          await tx.partnerSetup.create({ data: { partnerId: current.id, purpose: 'PASSWORD_RESET', tokenHash: tokenHash(raw), expiresAt: new Date(Date.now() + 30 * 60 * 1000) } });
          await enqueueMail(tx, { recipient: address, template: 'PARTNER_PASSWORD_RESET', text: `A password reset was requested for your CohortOS partner account (${current.code}). Open this one-time link within 30 minutes: ${origin}/referral?reset=${raw}. Your authenticator remains required at sign-in. If you did not request this, ignore this message; your password will not change.` });
        });
      }
    }
    return { ok: true, delivery, message: 'If an active partner account matches that email, a one-time reset link will be sent.' };
  }

  @Post('partner-password-reset/complete')
  @HttpCode(200)
  async completePasswordReset(@Req() req: Request, @Body() body: unknown) {
    const x = parse(z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/), password: z.string().min(12).max(128) }), body);
    await reserveLogin(db, req.ip || 'local', 'partner-password-reset-token:' + tokenHash(x.token), true);
    const initial = await db.partnerSetup.findUnique({ where: { tokenHash: tokenHash(x.token) }, include: { partner: { include: { user: true } } } });
    if (!initial || initial.purpose !== 'PASSWORD_RESET' || initial.consumedAt || initial.expiresAt <= new Date() || !initial.partner.active || initial.partner.user.pending)
      throw new UnauthorizedException('This password reset link is invalid or expired. Request a new one.');
    const nextPassword = await passwordHash(x.password);
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM PartnerAccount WHERE id=${initial.partnerId} AND active=TRUE FOR UPDATE`;
      const current = await tx.partnerSetup.findUnique({ where: { id: initial.id }, include: { partner: { include: { user: true } } } });
      if (!current || current.purpose !== 'PASSWORD_RESET' || current.consumedAt || current.expiresAt <= new Date() || !current.partner.active || current.partner.user.pending)
        throw new UnauthorizedException('This password reset link is invalid or expired. Request a new one.');
      const consumed = await tx.partnerSetup.updateMany({ where: { id: current.id, purpose: 'PASSWORD_RESET', consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
      if (!consumed.count) throw new UnauthorizedException('This password reset link is invalid or expired. Request a new one.');
      const changed = await tx.user.updateMany({ where: { id: current.partner.userId, passwordHash: current.partner.user.passwordHash, pending: false }, data: { passwordHash: nextPassword } });
      if (!changed.count) throw new UnauthorizedException('This password reset link is invalid or expired. Request a new one.');
      await tx.loginSession.deleteMany({ where: { userId: current.partner.userId } });
      await tx.authChallenge.deleteMany({ where: { userId: current.partner.userId } });
      await tx.companyAuditEvent.create({ data: { actorId: current.partner.userId, action: 'PARTNER_PASSWORD_RESET:' + current.partner.code } });
      await enqueueMail(tx, { recipient: current.partner.user.email!, template: 'PARTNER_PASSWORD_RESET', text: `The password for your CohortOS partner account (${current.partner.code}) was changed using a one-time reset link. Your authenticator remains required at sign-in. If you did not make this change, contact the Company Owner immediately.` });
    });
    return { ok: true };
  }

  @Get('partners')
  async list(@Req() req: Request) {
    owner(await auth(req));
    const rows = await db.partnerAccount.findMany({ orderBy: { createdAt: 'desc' }, take: 500,
      select: { id: true, code: true, active: true, mobileLast4: true, panLast4: true, bankAccountLast4: true,
        createdAt: true, updatedAt: true, user: { select: { name: true, email: true, pending: true, totp: true } } } });
    return rows.map(p => ({ id: p.id, code: p.code, name: p.user.name, email: p.user.email,
      mobileLast4: p.mobileLast4, panLast4: p.panLast4, bankAccountLast4: p.bankAccountLast4,
      active: p.active, pendingActivation: p.user.pending,
      authenticatorEnabled: storedTotp(p.user.totp)?.state === 'active', createdAt: p.createdAt, updatedAt: p.updatedAt }));
  }

  @Post('partners')
  async create(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req); owner(actor);
    const x = parse(partnerFields, body);
    if (process.env.NODE_ENV === 'production' && !await mailReady(db))
      throw new ConflictException('Enable verified Company Mail before inviting a partner.');
    const setupToken = randomBytes(32).toString('hex');
    try {
      const result = await db.$transaction(async tx => {
        const user = await tx.user.create({ data: { id: randomUUID(), name: x.name, email: x.email,
          passwordHash: await passwordHash(randomBytes(32).toString('hex')), pending: true } });
        const partnerCode = code();
        const partner = await tx.partnerAccount.create({ data: { userId: user.id, code: partnerCode,
          encryptedMobile: encryptMailSecret(x.mobile), mobileLast4: x.mobile.slice(-4),
          encryptedPan: encryptMailSecret(x.pan), panLast4: x.pan.slice(-4),
          encryptedPayoutName: encryptMailSecret(x.payoutName), encryptedBankAccount: encryptMailSecret(x.bankAccount),
          bankAccountLast4: x.bankAccount.slice(-4), encryptedIfsc: encryptMailSecret(x.ifsc),
          encryptedUpi: x.upi ? encryptMailSecret(x.upi) : null } });
        await tx.partnerSetup.create({ data: { tokenHash: tokenHash(setupToken), partnerId: partner.id,
          expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) } });
        await enqueueMail(tx, { recipient: x.email, template: 'PARTNER_REGISTERED', text: createText(x.name, partnerCode, setupToken) });
        await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'PARTNER_CREATED:' + partnerCode,
          newValue: JSON.stringify({ name: x.name, email: x.email, active: true, invitationQueued: true }) } });
        return { id: partner.id, code: partner.code, name: user.name, email: user.email,
          pendingActivation: true, invitation: process.env.NODE_ENV === 'production' ? 'QUEUED' : 'LOCAL_PREVIEW' };
      });
      return result;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('A user with this email already exists.');
      throw e;
    }
  }

  @Patch('partners/:id')
  async edit(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req); owner(actor);
    const x = parse(partnerFields.partial(), body);
    if (!Object.keys(x).length) throw new ConflictException('Enter at least one field to update.');
    const existing = await db.partnerAccount.findUnique({ where: { id }, include: { user: true } });
    if (!existing) throw new NotFoundException('Partner not found.');
    const changedEmail = x.email !== undefined && x.email !== existing.user.email;
    if (changedEmail && process.env.NODE_ENV === 'production' && !await mailReady(db))
      throw new ConflictException('Enable verified Company Mail before changing a partner email.');
    const freshToken = changedEmail ? randomBytes(32).toString('hex') : undefined;
    try {
      return await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM PartnerAccount WHERE id=${id} FOR UPDATE`;
        const updated = await tx.partnerAccount.update({ where: { id }, data: {
          ...(x.mobile !== undefined ? { encryptedMobile: encryptMailSecret(x.mobile), mobileLast4: x.mobile.slice(-4) } : {}),
          ...(x.pan !== undefined ? { encryptedPan: encryptMailSecret(x.pan), panLast4: x.pan.slice(-4) } : {}),
          ...(x.payoutName !== undefined ? { encryptedPayoutName: encryptMailSecret(x.payoutName) } : {}),
          ...(x.bankAccount !== undefined ? { encryptedBankAccount: encryptMailSecret(x.bankAccount), bankAccountLast4: x.bankAccount.slice(-4) } : {}),
          ...(x.ifsc !== undefined ? { encryptedIfsc: encryptMailSecret(x.ifsc) } : {}),
          ...(x.upi !== undefined ? { encryptedUpi: x.upi ? encryptMailSecret(x.upi) : null } : {}),
        } });
        await tx.user.update({ where: { id: existing.userId }, data: {
          ...(x.name !== undefined ? { name: x.name } : {}),
          ...(changedEmail ? { email: x.email, pending: true, passwordHash: await passwordHash(randomBytes(32).toString('hex')),
            totp: null, recovery: null, lastStep: 0, totpResetRequired: true } : {}),
        } });
        if (changedEmail) {
          await tx.loginSession.deleteMany({ where: { userId: existing.userId } });
          await tx.authChallenge.deleteMany({ where: { userId: existing.userId } });
          await tx.partnerSetup.updateMany({ where: { partnerId: id, consumedAt: null }, data: { consumedAt: new Date() } });
          const raw = freshToken!;
          await tx.partnerSetup.create({ data: { tokenHash: tokenHash(raw), partnerId: id, expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) } });
          await enqueueMail(tx, { recipient: x.email!, template: 'PARTNER_REGISTERED', text: createText(x.name ?? existing.user.name, updated.code, raw) });
        }
        await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'PARTNER_UPDATED:' + existing.code,
          oldValue: JSON.stringify({ name: existing.user.name, email: existing.user.email, mobileLast4: existing.mobileLast4, panLast4: existing.panLast4, bankAccountLast4: existing.bankAccountLast4 }),
          newValue: JSON.stringify({ name: x.name ?? existing.user.name, email: x.email ?? existing.user.email,
            mobileLast4: x.mobile?.slice(-4) ?? existing.mobileLast4, panLast4: x.pan?.slice(-4) ?? existing.panLast4,
            bankAccountLast4: x.bankAccount?.slice(-4) ?? existing.bankAccountLast4, setupRequired: changedEmail }) } });
        return { ok: true, setupRequired: changedEmail };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('A user with this email already exists.');
      throw e;
    }
  }

  @Patch('partners/:id/access')
  async access(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req); owner(actor);
    const { active } = parse(z.strictObject({ active: z.boolean() }), body);
    return db.$transaction(async tx => {
      const current = await tx.partnerAccount.findUnique({ where: { id }, select: { id: true, code: true, active: true, userId: true } });
      if (!current) throw new NotFoundException('Partner not found.');
      if (current.active === active) return { active };
      await tx.partnerAccount.update({ where: { id }, data: { active } });
      if (!active) {
        await tx.loginSession.deleteMany({ where: { userId: current.userId } });
        await tx.authChallenge.deleteMany({ where: { userId: current.userId } });
      }
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: active ? 'PARTNER_ACTIVATED:' + current.code : 'PARTNER_DEACTIVATED:' + current.code,
        oldValue: JSON.stringify({ active: current.active }), newValue: JSON.stringify({ active }) } });
      return { active };
    });
  }

  @Post('partners/:id/setup-resend')
  async resend(@Req() req: Request, @Param('id') id: string) {
    const actor = await auth(req); owner(actor);
    if (process.env.NODE_ENV === 'production' && !await mailReady(db)) throw new ConflictException('Enable verified Company Mail before resending setup links.');
    const raw = randomBytes(32).toString('hex');
    return db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM PartnerAccount WHERE id=${id} FOR UPDATE`;
      const p = await tx.partnerAccount.findUnique({ where: { id }, include: { user: true } });
      if (!p || !p.active || !p.user.pending) throw new NotFoundException('An active pending partner was not found.');
      const recent = await tx.partnerSetup.count({ where: { partnerId: id, createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } } });
      const last = await tx.partnerSetup.findFirst({ where: { partnerId: id }, orderBy: { createdAt: 'desc' }, select: { createdAt: true } });
      if (recent >= 4) throw new ConflictException('Setup-link resend limit reached. Try again tomorrow.');
      if (last && last.createdAt.getTime() > Date.now() - 5 * 60 * 1000) throw new ConflictException('Wait five minutes before resending this link.');
      await tx.partnerSetup.updateMany({ where: { partnerId: id, consumedAt: null }, data: { consumedAt: new Date() } });
      await tx.partnerSetup.create({ data: { tokenHash: tokenHash(raw), partnerId: id, expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) } });
      await enqueueMail(tx, { recipient: p.user.email!, template: 'PARTNER_REGISTERED', text: createText(p.user.name, p.code, raw) });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'PARTNER_SETUP_RESENT:' + p.code } });
      return { queued: true, delivery: process.env.NODE_ENV === 'production' ? 'LIVE_QUEUE' : 'LOCAL_PREVIEW' };
    });
  }

  @Get('partners/me')
  async me(@Req() req: Request) {
    const actor = await auth(req);
    if (actor.role !== 'PARTNER') throw new ForbiddenException();
    const p = await db.partnerAccount.findFirst({ where: { userId: actor.userId, active: true },
      select: { code: true, createdAt: true, mobileLast4: true, panLast4: true, bankAccountLast4: true, user: { select: { totpResetRequired: true } } } });
    if (!p) throw new NotFoundException();
    return { name: actor.name, code: p.code, createdAt: p.createdAt, mobileLast4: p.mobileLast4, panLast4: p.panLast4,
      bankAccountLast4: p.bankAccountLast4, authenticatorRequired: p.user.totpResetRequired };
  }

  @Post('partners/:id/reveal-details')
  async revealDetails(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req); owner(actor);
    const { ownerCode } = parse(z.strictObject({ ownerCode: z.string().regex(/^\d{6}$/) }), body);
    const p = await db.partnerAccount.findUnique({ where: { id } });
    if (!p) throw new NotFoundException('Partner not found.');
    const ownerUser = await db.user.findUniqueOrThrow({ where: { id: actor.userId }, select: { totp: true, lastStep: true } });
    const totp = storedTotp(ownerUser.totp);
    if (totp?.state !== 'active') throw new ForbiddenException('Set up the Company Owner authenticator first.');
    if (await totpLocked(actor.userId)) throw new ForbiddenException('Company Owner authenticator is temporarily locked.');
    const step = matchingTotpStep(readTotpSecret(totp), ownerCode, ownerUser.lastStep);
    if (step === null) { await totpFailed({ id: actor.userId }, null); throw new ForbiddenException('Enter a fresh Company Owner authenticator code.'); }
    const claimed = await db.user.updateMany({ where: { id: actor.userId, totp: ownerUser.totp, lastStep: { lt: step } }, data: { lastStep: step } });
    if (!claimed.count) throw new ForbiddenException('This Company Owner code was already used.');
    await db.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'PARTNER_DETAILS_VIEWED:' + p.code } });
    return { name: decryptMailSecret(p.encryptedPayoutName), mobile: decryptMailSecret(p.encryptedMobile),
      pan: decryptMailSecret(p.encryptedPan), bankAccount: decryptMailSecret(p.encryptedBankAccount),
      ifsc: decryptMailSecret(p.encryptedIfsc), upi: p.encryptedUpi ? decryptMailSecret(p.encryptedUpi) : null };
  }

  @Post('partners/:id/authenticator-reset')
  async resetAuthenticator(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req); owner(actor);
    if (process.env.NODE_ENV === 'production' && !await mailReady(db)) throw new ConflictException('Enable verified Company Mail before resetting an authenticator.');
    const x = parse(z.strictObject({ method: z.enum(['VIDEO_CALL', 'DOCUMENT_CHECK', 'REGISTERED_EMAIL_CALLBACK']),
      verifierName: person, notes: z.string().trim().min(20).max(2000), ownerCode: z.string().regex(/^\d{6}$/), confirmed: z.literal(true) }), body);
    const release = await reserveLogin(db, req.ip || 'local', 'partner-authenticator-reset:' + actor.userId, true);
    const setupToken = randomBytes(32).toString('hex');
    const replacementPassword = await passwordHash(randomBytes(32).toString('hex'));
    try {
      return await db.$transaction(async tx => {
        const ownerUser = await tx.user.findUniqueOrThrow({ where: { id: actor.userId }, select: { id: true, totp: true, lastStep: true } });
        const totp = storedTotp(ownerUser.totp);
        if (totp?.state !== 'active') throw new ForbiddenException('Set up the Company Owner authenticator first.');
        if (await totpLocked(actor.userId)) throw new ForbiddenException('Company Owner authenticator is temporarily locked.');
        const step = matchingTotpStep(readTotpSecret(totp), x.ownerCode, ownerUser.lastStep);
        if (step === null) { await totpFailed({ id: actor.userId }, null); throw new ForbiddenException('Enter a fresh Company Owner authenticator code.'); }
        const p = await tx.partnerAccount.findUnique({ where: { id }, include: { user: true } });
        if (!p || !p.active || storedTotp(p.user.totp)?.state !== 'active') throw new NotFoundException('Active partner authenticator not found.');
        const claimed = await tx.user.updateMany({ where: { id: ownerUser.id, totp: ownerUser.totp, lastStep: { lt: step } }, data: { lastStep: step } });
        if (!claimed.count) throw new ForbiddenException('This Company Owner code was already used.');
        await tx.user.update({ where: { id: p.userId }, data: { passwordHash: replacementPassword, pending: true, totp: null, recovery: null, lastStep: 0, totpResetRequired: true } });
        await tx.loginSession.deleteMany({ where: { userId: p.userId } });
        await tx.authChallenge.deleteMany({ where: { userId: p.userId } });
        await tx.rateBucket.deleteMany({ where: { key: authDigest('totp-lock', p.userId) } });
        await tx.partnerSetup.updateMany({ where: { partnerId: id, consumedAt: null }, data: { consumedAt: new Date() } });
        await tx.partnerSetup.create({ data: { tokenHash: tokenHash(setupToken), partnerId: id, expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000) } });
        await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'PARTNER_AUTHENTICATOR_RESET:' + p.code,
          newValue: JSON.stringify({ method: x.method, verifier: x.verifierName, notes: encryptMailSecret(x.notes) }) } });
        await enqueueMail(tx, { recipient: p.user.email!, template: 'PARTNER_REGISTERED', text: `${createText(p.user.name, p.code, setupToken)} Your password and authenticator were reset after verified support. If you did not request this, contact the Company Owner.` });
        return { reset: true };
      });
    } finally { await release(); }
  }
}
