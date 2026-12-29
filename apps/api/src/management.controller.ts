import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Body,
  Req,
  ForbiddenException,
  ConflictException,
  NotFoundException,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request } from 'express';
import { createHash, randomBytes } from 'node:crypto';
import { demoAcademySlugs, passwordHash, reserveLogin } from './security';
import { issueId } from './identities';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Auth, auth, db } from './access';
import { seedInstituteDefaults } from './institute-defaults';
import { enqueueMail, encryptMailSecret, mailReady } from './mail-outbox';
import { matchingTotpStep, readTotpSecret, storedTotp } from './totp-security';
import { authDigest } from './security';
import { configuration, demoAllowed } from './sms';
import { brand, admin, parse, audit, label } from './controller-utils';
import { academyProfileFields, validGstin } from './academy-profile';
const email = z
  .string()
  .email()
  .max(180)
  .transform((x) => x.toLowerCase());
const password = z.string().min(12).max(128);
const slug = z
  .string()
  .regex(/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/)
  .refine((x) => !['platform', 'panel', 'referral'].includes(x) && (process.env.NODE_ENV !== 'production' || !demoAcademySlugs.includes(x)), 'This academy code is reserved.');
const batchFields = z.strictObject({ name: label, program: label });
const batchLinks = {
  terms: true,
  students: true,
  teachers: true,
  resources: true,
  curriculum: true,
  periods: true,
} as const;
function platform(a: Auth) {
  if (a.role !== 'PLATFORM') throw new ForbiddenException();
}
@Controller()
export class ManagementController {
  @Get('academies/:id/admin-authenticators')
  async adminAuthenticators(@Req() req: Request, @Param('id') id: string) {
    platform(await auth(req));
    const academy = await db.tenant.findUnique({ where: { id }, select: { id: true } });
    if (!academy) throw new NotFoundException('Academy not found.');
    const rows = await db.publicIdentity.findMany({
      where: { tenantId: id, kind: 'AID', member: { role: 'ADMIN', disabledAt: null } },
      select: { code: true, member: { select: { user: { select: {
        name: true, email: true, totp: true, mobile: true, verified: true, mobileVerifiedAt: true,
        pending: true,
      } } } } },
      orderBy: { code: 'asc' }, take: 100,
    });
    const sms = await configuration(db, id);
    const smsSetupMode = sms.mode === 'live' && sms.vendor === '2Factor'
      ? 'configured-unverified' : await demoAllowed(db, id) && sms.mode === 'development'
        ? 'local-demo' : 'unavailable';
    const mails = await db.mailOutbox.findMany({where:{tenantId:id,
      template:{in:['ACADEMY_REGISTERED','SETUP_LINK_RESEND']}},
      select:{recipient:true,status:true,deliveryScope:true,createdAt:true},
      orderBy:{createdAt:'desc'},take:500});
    const latestMail = new Map<string, typeof mails[number]>();
    for (const mail of mails) if (!latestMail.has(mail.recipient)) latestMail.set(mail.recipient,mail);
    return rows.map(row => ({ code: row.code, name: row.member!.user.name,
      email: row.member!.user.email?.replace(/^(.{1,2}).*(@.*)$/, '$1***$2') ?? null,
      authenticatorEnabled: storedTotp(row.member!.user.totp)?.state === 'active',
      recoveryMobileVerified: !!(row.member!.user.mobile && row.member!.user.verified && row.member!.user.mobileVerifiedAt),
      setupPending: row.member!.user.pending,
      smsSetupMode,
      setupMail: row.member!.user.pending && row.member!.user.email
        ? (() => { const mail = latestMail.get(row.member!.user.email!.toLowerCase());
          return mail ? {status:mail.status,scope:mail.deliveryScope,queuedAt:mail.createdAt} : null; })() : null,
    }));
  }

  @Post('academies/:id/admin-authenticator-reset')
  async resetAdminAuthenticator(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    platform(actor);
    const x = parse(z.strictObject({
      adminCode: z.string().trim().min(3).max(80),
      method: z.enum(['VIDEO_CALL', 'DOCUMENT_CHECK', 'REGISTERED_MOBILE_CALLBACK']),
      verifierName: z.string().trim().min(3).max(120),
      notes: z.string().trim().min(20).max(2000),
      ownerCode: z.string().regex(/^\d{6}$/),
      confirmed: z.literal(true),
    }), body);
    if (process.env.NODE_ENV === 'production' && !await mailReady(db))
      throw new ConflictException('Enable verified Company Mail before resetting an authenticator.');
    const release = await reserveLogin(db, req.ip || 'local', 'authenticator-reset:' + actor.userId, true);
    const result = await db.$transaction(async tx => {
      const owner = await tx.user.findUniqueOrThrow({ where: { id: actor.userId },
        select: { id: true, totp: true, lastStep: true } });
      const ownerTotp = storedTotp(owner.totp);
      if (ownerTotp?.state !== 'active') throw new ForbiddenException('Set up your own authenticator before resetting another account.');
      const step = matchingTotpStep(readTotpSecret(ownerTotp), x.ownerCode, owner.lastStep);
      if (step === null) throw new UnauthorizedException('Enter a fresh Company Owner authenticator code.');
      const academy = await tx.tenant.findUnique({ where: { id }, select: { id: true } });
      if (!academy) throw new NotFoundException('Academy not found.');
      const identity = await tx.publicIdentity.findUnique({ where: { tenantId_code: { tenantId: id, code: x.adminCode.toUpperCase() } },
        select: { kind: true, member: { select: { role: true, disabledAt: true, user: { select: {
          id: true, name: true, email: true, mobile: true, verified: true, mobileVerifiedAt: true, totp: true,
        } } } } } });
      if (identity?.kind !== 'AID' || identity.member?.role !== 'ADMIN' || identity.member.disabledAt)
        throw new NotFoundException('Active academy administrator not found.');
      const target = identity.member.user;
      if (storedTotp(target.totp)?.state !== 'active') throw new ConflictException('This administrator has no active authenticator.');
      if (!target.email || !target.mobile || !target.verified || !target.mobileVerifiedAt)
        throw new ConflictException('Verify the administrator email and recovery mobile before reset.');
      const claimed = await tx.user.updateMany({ where: { id: owner.id, totp: owner.totp, lastStep: { lt: step } }, data: { lastStep: step } });
      if (!claimed.count) throw new UnauthorizedException('This Company Owner code was already used.');
      const reset = await tx.user.updateMany({ where: { id: target.id, totp: target.totp },
        data: { totp: null, recovery: null, lastStep: 0, totpResetRequired: true } });
      if (!reset.count) throw new ConflictException('Administrator security changed. Refresh and try again.');
      await tx.loginSession.deleteMany({ where: { userId: target.id } });
      await tx.authChallenge.deleteMany({ where: { userId: target.id } });
      await tx.rateBucket.deleteMany({ where: { key: authDigest('totp-lock', target.id) } });
      await tx.authenticatorResetVerification.create({ data: { tenantId: id, targetUserId: target.id,
        actorId: actor.userId, method: x.method, verifierName: x.verifierName,
        encryptedNotes: encryptMailSecret(x.notes) } });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'AUTHENTICATOR_RESET:' + x.adminCode.toUpperCase() } });
      await enqueueMail(tx, { tenantId: id, recipient: target.email, template: 'AUTHENTICATOR_RESET',
        text: `${target.name}, your CohortOS authenticator was reset after identity verification by the Company Owner. Your existing sessions and recovery codes were revoked. Sign in using your verified mobile and set up a new authenticator. If you did not request this, contact your company administrator immediately.` });
      return { reset: true };
    });
    await release();
    return result;
  }
  @Post('academies/:id/admin-setup-resend')
  async resendAdminSetup(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    platform(actor);
    const { adminCode } = parse(z.strictObject({adminCode:z.string().trim().min(3).max(80)}),body);
    if (process.env.NODE_ENV === 'production' && !await mailReady(db))
      throw new ConflictException('Enable verified Company Mail before resending setup links.');
    const rawToken = randomBytes(32).toString('hex');
    const result = await db.$transaction(async tx => {
      const identity = await tx.publicIdentity.findUnique({where:{tenantId_code:{tenantId:id,code:adminCode.toUpperCase()}},
        select:{kind:true,member:{select:{id:true,role:true,disabledAt:true,user:{select:{id:true,email:true,name:true,pending:true,mobile:true,verified:true}}}}}});
      if (identity?.kind !== 'AID' || identity.member?.role !== 'ADMIN' || identity.member.disabledAt ||
          !identity.member.user.pending || !identity.member.user.email || !identity.member.user.mobile || identity.member.user.verified) {
        const member = await tx.membership.findFirst({where:{tenantId:id,role:'ADMIN',disabledAt:null},
          select:{user:{select:{pending:true,verified:true}}}});
        if (member && !member.user.pending && member.user.verified)
          throw new ConflictException('This academy administrator has already activated the account. Use the password recovery flow if they cannot sign in.');
        throw new NotFoundException('Pending academy administrator not found.');
      }
      const user = identity.member.user;
      await tx.$queryRaw`SELECT id FROM User WHERE id=${user.id} FOR UPDATE`;
      const dayAgo = new Date(Date.now()-24*60*60*1000);
      const recent = await tx.academyAdminSetup.findMany({where:{userId:user.id,createdAt:{gte:dayAgo}},
        orderBy:{createdAt:'desc'},select:{createdAt:true},take:4});
      if (recent.length >= 4) throw new ConflictException('Setup link resend limit reached. Try again tomorrow.');
      if (recent[0] && recent[0].createdAt.getTime() > Date.now()-5*60*1000)
        throw new ConflictException('Wait five minutes before resending this setup link.');
      await tx.academyAdminSetup.updateMany({where:{userId:user.id,consumedAt:null},data:{consumedAt:new Date()}});
      const expiresAt = new Date(Date.now()+48*60*60*1000);
      await tx.academyAdminSetup.create({data:{tokenHash:createHash('sha256').update(rawToken).digest('hex'),
        tenantId:id,userId:user.id,expiresAt}});
      const tenant = await tx.tenant.findUniqueOrThrow({where:{id},select:{name:true,slug:true}});
      await enqueueMail(tx,{tenantId:id,recipient:user.email!,template:'SETUP_LINK_RESEND',
        text:`${user.name}, your ${tenant.name} CohortOS account setup link was reissued. Open this one-time link within 48 hours: ${process.env.APP_ORIGIN}/${tenant.slug}?setup=${rawToken}. Your registered mobile will receive a verification code before you can choose a password. Earlier setup links are no longer valid.`});
      await tx.auditEvent.create({data:{tenantId:id,actorId:actor.userId,action:'ADMIN_SETUP_LINK_RESENT:'+adminCode.toUpperCase()}});
      await tx.companyAuditEvent.create({data:{actorId:actor.userId,action:'ADMIN_SETUP_LINK_RESENT:'+adminCode.toUpperCase()}});
      return {queued:true,expiresAt};
    });
    return result;
  }
  @Post('batches') async addBatch(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req);
    const tenantId = admin(a);
    const x = parse(batchFields, body);
    try {
      return await db.$transaction(async (tx) => {
        const program = await tx.program.upsert({
          where: { tenantId_name: { tenantId, name: x.program } },
          create: { tenantId, name: x.program },
          update: {},
        });
        const b = await tx.batch.create({
          data: { id: randomUUID(), tenantId, name: x.name, program: program.name },
        });
        await audit(tx, a, tenantId, 'BATCH_CREATED');
        return b;
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('Batch already exists');
      throw e;
    }
  }
  @Get('batches/manage')
  async batches(@Req() req: Request) {
    const tenantId = admin(await auth(req));
    const [batches, papers] = await Promise.all([
      db.batch.findMany({
        where: { tenantId },
        orderBy: { name: 'asc' },
        select: { id: true, name: true, program: true, _count: { select: batchLinks } },
      }),
      db.paper.groupBy({ by: ['batchId'], where: { tenantId }, _count: true }),
    ]);
    const paperCounts = new Map(papers.map((paper) => [paper.batchId, paper._count]));
    return batches.map(({ _count, ...batch }) => ({
      ...batch,
      students: _count.students,
      linked: Object.values(_count).some((count) => count > 0) || (paperCounts.get(batch.id) ?? 0) > 0,
    }));
  }

  @Patch('batches/:id')
  async editBatch(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    const tenantId = admin(actor);
    const { name, program, previous } = parse(batchFields.extend({ previous: batchFields }), body);
    try {
      return await db.$transaction(async (tx) => {
        const key = { tenantId_id: { tenantId, id } };
        const batch = await tx.batch.findUnique({ where: key });
        if (!batch) throw new NotFoundException('Batch not found.');
        await tx.program.upsert({
          where: { tenantId_name: { tenantId, name: program } },
          create: { tenantId, name: program },
          update: {},
        });
        const changed = await tx.batch.updateMany({
          where: { tenantId, id, name: previous.name, program: previous.program },
          data: { name, program },
        });
        if (!changed.count)
          throw new ConflictException('The batch changed. Reopen it to load the latest details.');
        await audit(tx, actor, tenantId, 'BATCH_UPDATED:' + id,
          { name: batch.name, program: batch.program }, { name, program });
        return { id, name, program };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002')
        throw new ConflictException('A batch with this name already exists.');
      throw error;
    }
  }

  @Delete('batches/:id')
  async deleteBatch(@Req() req: Request, @Param('id') id: string) {
    const actor = await auth(req);
    const tenantId = admin(actor);
    const linked = () =>
      new ConflictException('This batch has linked records or history and cannot be deleted.');
    try {
      return await db.$transaction(async (tx) => {
        // Serialize with paper scheduling because Paper.batchId is not a foreign key.
        await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${tenantId} FOR UPDATE`;
        const key = { tenantId_id: { tenantId, id } };
        const batch = await tx.batch.findUnique({
          where: key,
          select: { name: true, program: true, _count: { select: batchLinks } },
        });
        if (!batch) throw new NotFoundException('Batch not found.');
        if (
          Object.values(batch._count).some((count) => count > 0) ||
          (await tx.paper.count({ where: { tenantId, batchId: id } }))
        )
          throw linked();
        await tx.batch.delete({ where: key });
        await audit(tx, actor, tenantId, 'BATCH_DELETED:' + id,
          { name: batch.name, program: batch.program }, { deleted: true });
        return { deleted: true };
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003')
        throw linked();
      throw error;
    }
  }

  @Post('academies/status')
  async status(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    platform(actor);
    const { id, active } = parse(z.strictObject({ id: label, active: z.boolean() }), body);
    await db.$transaction(async (tx) => {
      const current = await tx.tenant.findUnique({where:{id}});
      if (!current || current.active === active) throw new ConflictException('Academy status changed. Refresh and try again.');
      if (active && current.instituteType) await seedInstituteDefaults(tx,id,current.instituteType);
      const changed = await tx.tenant.updateMany({ where: { id, active: !active }, data: { active } });
      if (!changed.count) throw new ConflictException('Academy status changed. Refresh and try again.');
      if (!active) {
        await tx.loginSession.deleteMany({ where: { tenantId: id } });
        await tx.authChallenge.deleteMany({ where: { tenantId: id } });
      }
      await audit(tx, actor, id, active ? 'ACADEMY_ACTIVATED' : 'ACADEMY_DEACTIVATED',
        { active: current.active }, { active });
    });
    return { active };
  }
  @Post('academies') async academy(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req);
    platform(a);
    const x = parse(
      z.strictObject({
        name: label,
        slug,
        adminName: label,
        adminEmail: email,
        adminMobile: z.string().trim().regex(/^(?:\+91)?[6-9]\d{9}$/).transform(value => value.slice(-10)),
        gift: z.number().int().min(1).max(1000000).optional(),
        instituteType: z.enum(['JEE', 'NEET', 'JEE_NEET']),
        testsEnabled: z.boolean().optional(),
        examsEnabled: z.boolean().optional(),
        ...academyProfileFields,
      }),
      body,
    );
    if (x.gstin && !validGstin(x.gstin, x.pan))
      throw new BadRequestException('GSTIN checksum or PAN does not match the academy PAN.');
    if (process.env.NODE_ENV === 'production' && !await mailReady(db))
      throw new ConflictException('Enable verified Company Mail before creating an academy administrator account.');
    const adminHash = await passwordHash(randomBytes(32).toString('hex')),
      setupToken = randomBytes(32).toString('hex');
    try {
      return await db.$transaction(async (tx) => {
        const t = await tx.tenant.create({
          data: {
            id: randomUUID(),
            slug: x.slug,
            name: x.name,
            displayName: x.name,
            instituteType: x.instituteType,
            testsEnabled: x.testsEnabled,
            examsEnabled: x.examsEnabled,
            examGift: x.gift,
            examCredits: x.gift,
            kycStatus: 'DOCS_PENDING',
          },
        });
        await tx.academyProfile.create({data:{tenantId:t.id,legalName:x.legalName,address:x.address,
          city:x.city,state:x.state,pincode:x.pincode,phone:x.phone,email:x.email,
          ownerName:x.ownerName,encryptedPan:encryptMailSecret(x.pan),
          encryptedGstin:x.gstin ? encryptMailSecret(x.gstin) : null,aadhaarLast4:x.aadhaarLast4}});
        const u = await tx.user.create({
          data: {
            id: randomUUID(),
            email: x.adminEmail,
            name: x.adminName,
            passwordHash: adminHash,
            mobile: x.adminMobile,
            pending: true,
          },
        });
        const adminMember = await tx.membership.create({
          data: { id: randomUUID(), tenantId: t.id, userId: u.id, role: 'ADMIN' },
        });
        const adminId = await issueId(tx, t.id, 'AID', adminMember.id);
        await tx.academyAdminSetup.create({data:{tokenHash:createHash('sha256').update(setupToken).digest('hex'),
          tenantId:t.id,userId:u.id,expiresAt:new Date(Date.now()+48*60*60*1000)}});
        await audit(tx, a, t.id, 'ACADEMY_CREATED');
        await seedInstituteDefaults(tx,t.id,x.instituteType);
        await enqueueMail(tx, {
          tenantId: t.id, recipient: x.adminEmail, template: 'ACADEMY_REGISTERED',
          text: `${x.adminName}, your ${x.name} CohortOS academy account is ready to set up. Open this one-time link within 48 hours: ${process.env.APP_ORIGIN}/${x.slug}?setup=${setupToken}. You will verify your registered mobile and choose your password. After sign-in, set up your authenticator in Account security.`,
        });
        if (x.gift) await audit(tx, a, t.id, 'WELCOME_CREDITS:' + x.gift);
        return { ...brand(t), adminId, setupEmailQueued: true };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
        throw new ConflictException('Academy slug or admin email already exists');
      throw e;
    }
  }
  @Patch('academies/:id/institute-type')
  async changeInstituteType(@Req() req: Request, @Param('id') id: string, @Body() body: unknown) {
    const actor = await auth(req);
    platform(actor);
    const { instituteType } = parse(z.strictObject({instituteType:z.enum(['JEE','NEET','JEE_NEET'])}),body);
    return db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${id} FOR UPDATE`;
      const previous = await tx.tenant.findUnique({where:{id}});
      if (!previous) throw new NotFoundException('Academy not found.');
      if (previous.instituteType === instituteType) return {instituteType};
      await tx.tenant.update({where:{id},data:{instituteType}});
      await seedInstituteDefaults(tx,id,instituteType);
      await audit(tx,actor,id,`INSTITUTE_TYPE:${previous.instituteType}->${instituteType}`,
        { instituteType: previous.instituteType }, { instituteType });
      return {instituteType};
    });
  }

}
