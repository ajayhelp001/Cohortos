import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpException,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthChallenge, PrismaClient, Role, User } from '@prisma/client';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { z } from 'zod';
import type { Request, Response } from 'express';
import { configuration, configSchema, deliver, demoAllowed, saveSms } from './sms';
import { lockCalendar, todayIST } from './calendar';
import { passwordHash, verifyPassword, reserveLogin, authDigest } from './security';
import { attemptChallenge, consumeChallenge, issueChallenge, matchesChallenge } from './auth-challenges';
import { createTotpSecret, matchingTotpStep, readTotpSecret, saveTotpSecret, storedTotp, totpFor } from './totp-security';
import { validate as read } from './validation';
const companyCookie = process.env.NODE_ENV === 'production' ? '__Host-cohortos_company' : 'cohortos_company';
const companySessionMs = 30 * 60 * 1000;

export const db = new PrismaClient({
  log: [],
  errorFormat: 'minimal',
  // Keep lock acquisition and execution bounded while allowing for slow local I/O.
  transactionOptions: { maxWait: 5000, timeout: 15000 },
});
const cookie = 'cohortos_session';
const opts = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};
function freshCode() {
  const value = randomInt(100000, 999999);
  return String(value >= 123456 ? value + 1 : value);
}
const token = () => randomBytes(32).toString('hex');
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const digest = (req: Request) => hash(String(req.cookies?.[companyCookie] || req.cookies?.[cookie] || ''));
const fail = () =>
  new UnauthorizedException('Invalid credentials, expired code or unavailable account.');
export const mobile = z
  .string()
  .trim()
  .regex(/^(?:\+91)?[6-9]\d{9}$/, 'Enter a 10-digit Indian mobile number.')
  .transform((v) => v.slice(-10));
const account = {
  academy: z.string().trim().toLowerCase().min(1).max(50),
  identifier: z.string().trim().min(1).max(180),
};
async function find(academy: string, id: string) {
  if (academy === 'referral') {
    const code = id.toUpperCase();
    const partner = id.includes('@')
      ? await db.partnerAccount.findFirst({ where: { active: true, user: { email: id.toLowerCase() } }, include: { user: true } })
      : await db.partnerAccount.findUnique({ where: { code }, include: { user: true } });
    return partner ? { ...partner.user, memberships: [] } : null;
  }
  const phone = mobile.safeParse(id);
  // Public IDs are unique only inside an academy. Resolve through the
  // academy-scoped unique index instead of a nested user/membership search.
  if (!phone.success && !id.includes('@') && academy !== 'platform') {
    const tenant = await db.tenant.findUnique({ where: { slug: academy }, select: { id: true, active: true } });
    if (!tenant?.active) return null;
    const identity = await db.publicIdentity.findUnique({
      where: { tenantId_code: { tenantId: tenant.id, code: id.toUpperCase() } },
      select: { memberId: true },
    });
    if (!identity?.memberId) return null;
    const member = await db.membership.findUnique({
      where: { tenantId_id: { tenantId: tenant.id, id: identity.memberId } },
      include: { user: true, student: { select: { deactivatedAt: true, statusVersion: true } } },
    });
    if (!member || member.disabledAt || member.student?.deactivatedAt) return null;
    const { user, ...membership } = member;
    return { ...user, memberships: [membership] };
  }
  if (id.includes('@')) {
    const user = await db.user.findUnique({
      where: { email: id.toLowerCase() },
      include: { memberships: {
        where: { tenant: { slug: academy, active: true }, disabledAt: null },
        include: { student: { select: { deactivatedAt: true, statusVersion: true } } },
      } },
    });
    if (!user) return null;
    if (academy === 'platform') return user.platformOwner ? user : null;
    return user.memberships.length === 1 && !user.memberships[0].student?.deactivatedAt ? user : null;
  }
  const scope =
    academy === 'platform'
      ? { platformOwner: true }
      : {
          memberships: {
            some: {
              tenant: { slug: academy, active: true },
              disabledAt: null,
              NOT: { student: { is: { deactivatedAt: { not: null } } } },
            },
          },
        };
  const match = phone.success
    ? { mobile: phone.data, verified: true, mobileVerifiedAt: { not: null } }
    : id.includes('@')
      ? { email: id.toLowerCase() }
      : {
          memberships: {
            some: { tenant: { slug: academy, active: true }, disabledAt: null, identities: { some: { code: id.toUpperCase() } } },
          },
        };
  const users = await db.user.findMany({
    where: { AND: [scope, match] },
    take: 2,
    include: {
      memberships: {
        where: { tenant: { slug: academy, active: true }, disabledAt: null },
        include: { student: { select: { statusVersion: true } } },
      },
    },
  });
  return users.length === 1 ? users[0] : null;
}
export type Auth = {
  userId: string;
  name: string;
  role: Role | 'PLATFORM' | 'PARTNER';
  tenantId: string | null;
  memberId: string | null;
  roles: string[];
  sid: string;
};
export async function auth(req: Request): Promise<Auth> {
  const s = await db.loginSession.findUnique({
    where: { digest: digest(req) },
    include: { user: true },
  });
  if (!s || s.role.startsWith('TRUST_') || s.expires <= new Date() || s.user.pending) throw fail();
  if (s.user.totpResetRequired && !new Set(['/session', '/devices', '/totp/setup', '/totp/confirm', '/partners/me', '/logout']).has(req.path))
    throw new ForbiddenException('Set up a new authenticator before using this account.');
  if (s.role === 'PLATFORM') {
    if (!req.cookies?.[companyCookie] || !s.user.platformOwner) throw fail();
    if (s.expires.getTime() - Date.now() < 25 * 60 * 1000) {
      const refreshed = new Date(Date.now() + companySessionMs);
      await db.loginSession.updateMany({ where: { id: s.id, expires: { gt: new Date() } }, data: { expires: refreshed } });
    }
  }
  const base = { userId: s.userId, name: s.user.name, sid: s.id, tenantId: s.tenantId };
  if (!s.tenantId && s.role === 'PARTNER') {
    if (!(await db.partnerAccount.findFirst({ where: { userId: s.userId, active: true }, select: { id: true } }))) throw fail();
    return { ...base, role: 'PARTNER', memberId: null, roles: ['PARTNER'] };
  }
  if (!s.tenantId && s.role === 'PLATFORM' && s.user.platformOwner && s.id.startsWith('otp-'))
    return { ...base, role: 'PLATFORM', memberId: null, roles: ['PLATFORM'] };
  if (!s.tenantId) throw fail();
  const m = await db.membership.findUnique({
    where: { tenant: { active: true }, disabledAt: null, tenantId_userId: { tenantId: s.tenantId, userId: s.userId } },
    include: { grants: true, tenant: {select:{kycStatus:true}}, student: { select: { deactivatedAt: true } } },
  });
  if (!m || m.student?.deactivatedAt || (m.role === 'ADMIN' && !s.id.startsWith('otp-'))) throw fail();
  if (m.tenant.kycStatus !== 'ACTIVE' &&
      !(m.role === 'ADMIN' && (req.path.startsWith('/kyc/') || ['/session','/logout','/totp/setup','/totp/confirm','/devices'].includes(req.path))))
    throw new ForbiddenException('Academy KYC approval is required before using this workspace.');
  const roles = [m.role, ...m.grants.map((g) => g.role).filter((r) => r !== 'ADMIN')];
  const role = roles.find((r) => r === s.role);
  if (!role) throw fail();
  return { ...base, memberId: m.id, role, roles };
}
type Challenge = {
  kind: 'activate' | 'admin_setup' | 'reset' | 'bind' | 'mfa';
  user: User;
  tenantId: string | null;
  role: string;
  sid?: string;
  studentVersion?: number;
};
async function challenge(
  data: Challenge,
  phone: string,
) {
  const code = freshCode();
  const delivery = await deliver(db, data.tenantId, data.user.id, data.kind, phone, code);
  const mockCode = 'mockCode' in delivery ? delivery.mockCode : undefined;
  const ticket = await issueChallenge(db, { ...data, phone, code: mockCode || code, mock: !!mockCode });
  return { ticket, ...delivery, last4: phone.slice(-4) };
}
async function checkMode(c: AuthChallenge) {
  if (!c.codeHash) throw fail();
  const config = await configuration(db, c.tenantId);
  if (
    c.mock
      ? config.mode !== 'development' || !(await demoAllowed(db, c.tenantId))
      : config.mode !== 'live' || config.vendor !== '2Factor'
  )
    throw fail();
}
const totpLockKey = (userId: string) => authDigest('totp-lock', userId);
export async function totpLocked(userId: string) {
  const row = await db.rateBucket.findUnique({ where: { key: totpLockKey(userId) } });
  return !!row && row.count >= 5 && row.until > new Date();
}
export async function totpFailed(user: Pick<User, 'id'>, tenantId: string | null) {
  const key = totpLockKey(user.id), now = new Date(), until = new Date(now.getTime() + 15 * 60000);
  await db.$transaction(async tx => {
    await tx.$executeRaw`INSERT INTO RateBucket (\`key\`,\`count\`,\`until\`) VALUES (${key},1,${until})
      ON DUPLICATE KEY UPDATE \`count\`=IF(\`until\`<=${now},1,\`count\`+1),
      \`until\`=IF(\`until\`<=${now},${until},\`until\`)`;
    const row = await tx.rateBucket.findUniqueOrThrow({ where: { key } });
    if (row.count === 5) {
      if (tenantId) await tx.auditEvent.create({ data: { tenantId, actorId: user.id, action: 'AUTHENTICATOR_LOCKED' } });
      else await tx.companyAuditEvent.create({ data: { actorId: user.id, action: 'AUTHENTICATOR_LOCKED' } });
    }
  });
}
// A remembered browser is a revocable second factor, never an authenticated session.
const trustCookie = 'cohortos_browser';
const trustLifetime = 30 * 24 * 60 * 60 * 1000;
const browserDigest = (secret: string, user: User) =>
  hash(JSON.stringify(['browser', user.id, user.passwordHash, user.mobile, secret]));
async function remembered(req: Request, user: User, tenantId: string | null, role: string) {
  const raw = req.cookies?.[trustCookie];
  if (!user.verified || !user.mobile || typeof raw !== 'string' || !/^[0-9a-f]{64}$/.test(raw))
    return false;
  const grant = await db.loginSession.findUnique({ where: { digest: browserDigest(raw, user) } });
  if (!grant || grant.userId !== user.id || grant.tenantId !== tenantId || grant.expires <= new Date())
    return false;
  if (grant.role === 'TRUST_DEMO_' + role) {
    return (
      (await demoAllowed(db, tenantId)) && (await configuration(db, tenantId)).mode === 'development'
    );
  }
  return grant.role === 'TRUST_SMS_' + role;
}
async function start(
  req: Request,
  res: Response,
  user: User,
  tenantId: string | null,
  role: string,
  verifiedStep = false,
  remember?: 'DEMO' | 'SMS',
) {
  const raw = token();
  const browser = role !== 'PLATFORM' && remember && user.verified && user.mobile ? token() : undefined;
  await db.$transaction(async (tx) => {
    if (tenantId) {
      const rows = await tx.$queryRaw<{id:string}[]>`SELECT id FROM Tenant WHERE id = ${tenantId} AND active = TRUE FOR UPDATE`;
      if (!rows.length) throw fail();
    }
    if (role === 'PARTNER') {
      const rows = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM PartnerAccount WHERE userId = ${user.id} AND active = TRUE FOR UPDATE`;
      if (!rows.length) throw fail();
    }
    const ok = await tx.user.updateMany({
      where: {
        id: user.id,
        passwordHash: user.passwordHash,
        pending: false,
        mobile: user.mobile,
        verified: user.verified,
        ...(tenantId
          ? {
              memberships: {
                some: { tenantId, NOT: { student: { is: { deactivatedAt: { not: null } } } } },
              },
            }
          : {}),
      },
      data: { pending: false },
    });
    if (!ok.count) throw fail();
    await tx.loginSession.deleteMany({
      where: { OR: [{ digest: digest(req) }, { expires: { lte: new Date() } }] },
    });
    if (browser) {
      const previous = req.cookies?.[trustCookie];
      if (typeof previous === 'string')
        await tx.loginSession.deleteMany({
          where: { userId: user.id, digest: browserDigest(previous, user) },
        });
      await tx.loginSession.create({
        data: {
          userId: user.id,
          tenantId,
          role: 'TRUST_' + remember + '_' + role,
          digest: browserDigest(browser, user),
          device: (req.get('user-agent') || 'Browser').slice(0, 180),
          expires: new Date(Date.now() + trustLifetime),
        },
      });
    }
    await tx.loginSession.create({
      data: {
        id: verifiedStep ? 'otp-' + token() : undefined,
        userId: user.id,
        tenantId,
        role,
        digest: hash(raw),
        device: (req.get('user-agent') || 'Browser').slice(0, 180),
        expires: new Date(Date.now() + (role === 'PLATFORM' ? companySessionMs : 7200000)),
      },
    });
  });
  res.cookie(role === 'PLATFORM' ? companyCookie : cookie, raw, {
    ...opts, sameSite: role === 'PLATFORM' ? 'strict' : 'lax',
    ...(role === 'PLATFORM' ? {} : { maxAge: 7200000 }),
  });
  if (role === 'PLATFORM') res.clearCookie(cookie, opts);
  else res.clearCookie(companyCookie, { ...opts, sameSite: 'strict' });
  if (browser) res.cookie(trustCookie, browser, { ...opts, maxAge: trustLifetime });
  return { ok: true };
}
@Controller()
export class Access {
  @Post('partner-setup')
  @HttpCode(200)
  async finishPartnerSetup(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() body: unknown) {
    const x = read(z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/), password: z.string().min(12).max(128) }), body);
    const release = await reserveLogin(db, req.ip || 'local', 'partner-setup:' + hash(x.token), true);
    try {
      const setup = await db.partnerSetup.findUnique({ where: { tokenHash: hash(x.token) }, include: { partner: { include: { user: true } } } });
      if (!setup || setup.purpose !== 'ACTIVATION' || setup.consumedAt || setup.expiresAt <= new Date() || !setup.partner.active || !setup.partner.user.pending)
        throw fail();
      const nextPassword = await passwordHash(x.password);
      await db.$transaction(async tx => {
        await tx.$queryRaw`SELECT id FROM PartnerAccount WHERE id = ${setup.partnerId} AND active = TRUE FOR UPDATE`;
        const consumed = await tx.partnerSetup.updateMany({ where: { id: setup.id, consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
        if (!consumed.count) throw fail();
        const changed = await tx.user.updateMany({ where: { id: setup.partner.userId, pending: true, passwordHash: setup.partner.user.passwordHash },
          data: { passwordHash: nextPassword, pending: false, totp: null, recovery: null, lastStep: 0, totpResetRequired: true } });
        if (!changed.count) throw fail();
        await tx.partnerSetup.updateMany({ where: { partnerId: setup.partnerId, id: { not: setup.id }, consumedAt: null }, data: { consumedAt: new Date() } });
        await tx.companyAuditEvent.create({ data: { actorId: setup.partner.userId, action: 'PARTNER_SETUP_COMPLETED:' + setup.partner.code } });
      });
      const user = await db.user.findUniqueOrThrow({ where: { id: setup.partner.userId } });
      await release();
      return { ...(await start(req, res, user, null, 'PARTNER', true)), authenticatorRequired: true };
    } finally { await release(); }
  }
  @Post('academy-setup/start')
  @HttpCode(200)
  async startAcademySetup(@Req() req: Request, @Body() body: unknown) {
    const { token: raw } = read(z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/) }), body);
    const release = await reserveLogin(db, req.ip || 'local', 'academy-setup:' + hash(raw));
      const setup = await db.academyAdminSetup.findUnique({where:{tokenHash:hash(raw)}});
      if (!setup || setup.consumedAt || setup.expiresAt <= new Date()) throw fail();
      const tenant = await db.tenant.findUnique({where:{id:setup.tenantId},select:{active:true}});
      const user = await db.user.findUnique({where:{id:setup.userId},include:{memberships:{where:{tenantId:setup.tenantId,role:'ADMIN',disabledAt:null}}}});
      if (!tenant?.active || !user || !user.pending || user.memberships.length !== 1 || !user.mobile)
        throw fail();
      const result = await challenge({kind:'admin_setup',user,tenantId:setup.tenantId,role:'ADMIN',sid:setup.id},user.mobile);
      await release();
      return result;
  }
  @Get('activation/pending')
  async pendingActivation(@Req() req: Request, @Query() query: unknown) {
    const a = await auth(req);
    if (a.role !== 'ADMIN' || !a.tenantId) throw new ForbiddenException();
    const { q, page } = read(z.strictObject({
      q: z.string().trim().max(120).default(''),
      page: z.coerce.number().int().min(1).max(100000).default(1),
    }), query);
    const roles = (['STUDENT','PARENT'] as const).filter(role => role.includes(q.toUpperCase()));
    const term = q.replace(/[\\%_]/g, '\\$&');
    const tenant = await db.tenant.findUniqueOrThrow({ where: { id: a.tenantId }, select: { slug: true } });
    const members = await db.membership.findMany({
      where: { tenantId: a.tenantId, disabledAt: null, role: { in: ['STUDENT', 'PARENT'] },
        NOT: { student: { is: { deactivatedAt: { not: null } } } },
        ...(q ? { OR: [
          { user: { name: { contains: term } } },
          { identities: { some: { tenantId: a.tenantId, code: { contains: term } } } },
          { role: { in: roles } },
        ] } : {}),
        user: { OR: [{ pending: true }, { passwordHash: 'awaiting-setup' }] } },
      select: {
        role: true,
        user: { select: { name: true, mobile: true } },
        identities: { select: { code: true }, take: 1 },
      },
      orderBy: [{ user: { name: 'asc' } }, { id: 'asc' }],
      skip: (page - 1) * 100,
      take: 101,
    });
    return { academy: tenant.slug, accounts: members.slice(0, 100).map(m => ({
      role: m.role, name: m.user.name, mobileLast4: m.user.mobile?.slice(-4) ?? null,
      id: m.identities[0]?.code ?? null,
    })), hasMore: members.length > 100 };
  }
  @Post('login')
  @HttpCode(200)
  async login(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() body: unknown) {
    const x = read(
      z.strictObject({
        ...account,
        identifier: account.identifier.optional(),
        email: z.string().email().optional(),
        password: z.string().min(1).max(128),
      }),
      body,
    );
    if (!!x.identifier === !!x.email) throw new BadRequestException();
    const company = x.academy === 'platform';
    const privilegedLogin = company || x.academy === 'referral';
    const id = x.identifier || x.email!,
      release = await reserveLogin(db, req.ip || 'local', id.toLowerCase(), privilegedLogin);
    const u = await find(x.academy, id);
    if (company && await db.user.count({ where: { platformOwner: true } }) !== 1) throw fail();
    if (!(await verifyPassword(x.password, u?.passwordHash)) || !u || u.pending) {
      if (company) {
        const owner = await db.user.findFirst({ where: { platformOwner: true }, select: { id: true } });
        if (owner) await db.companyAuditEvent.create({ data: { actorId: owner.id, action: 'COMPANY_LOGIN_FAILED' } });
      }
      throw fail();
    }
    await release();
    const m = u.memberships[0],
      role = x.academy === 'referral' ? 'PARTNER' : m ? m.role : 'PLATFORM',
      tenantId = m?.tenantId || null;
    if (!m && !(x.academy === 'platform' && u.platformOwner) && role !== 'PARTNER') throw fail();
    if (role === 'PARTNER' && storedTotp(u.totp)?.state !== 'active')
      throw new ForbiddenException('Finish authenticator setup from your partner invitation before signing in.');
    if (role === 'ADMIN' || role === 'PLATFORM' || role === 'PARTNER') {
      const authenticator = storedTotp(u.totp);
      if (authenticator?.state === 'active') {
        if (await totpLocked(u.id)) throw fail();
        return { ticket: await issueChallenge(db, { kind: 'mfa', user: u, role, tenantId }),
          authenticator: true, canRecover: !!u.recovery && u.recovery !== '[]', canRemember: false };
      }
      // Privileged roles use an authenticator once enrolled; never bypass their
      // second factor with a remembered-browser cookie.
      const data = { kind: 'mfa' as const, user: u, role, tenantId };
      const canRecover = !!u.recovery && u.recovery !== '[]';
      try {
        const sent = await challenge(data, u.verified && u.mobile ? u.mobile : '');
        return { ...sent, canRecover, canRemember: false };
      } catch (error) {
        if (!canRecover) throw error;
        return { ticket: await issueChallenge(db, data), canRecover, recoveryOnly: true };
      }
    }
    return start(req, res, u, tenantId, role);
  }
  @Post('mfa')
  @HttpCode(200)
  async mfa(@Req() req: Request, @Res({ passthrough: true }) res: Response, @Body() body: unknown) {
    const { ticket, code } = read(
      z.strictObject({
        ticket: z.string(),
        code: z.string().trim().max(32),
        remember: z.boolean().optional(),
      }),
      body,
    );
    const c = await attemptChallenge(db, ticket);
    if (c.kind !== 'mfa') throw fail();
    const u = c.user;
    const authenticator = storedTotp(u.totp);
    if (authenticator?.state === 'active' && await totpLocked(u.id)) throw fail();
    const recovery: string[] = JSON.parse(u.recovery || '[]');
    const backup = recovery.includes(hash(code));
    const step = authenticator?.state === 'active' && !backup
      ? matchingTotpStep(readTotpSecret(authenticator), code, u.lastStep) : null;
    if (!backup && (authenticator?.state === 'active' ? step === null : !matchesChallenge(c, code))) {
      if (authenticator?.state === 'active') await totpFailed(u, c.tenantId);
      if (c.role === 'PLATFORM') await db.companyAuditEvent.create({ data: { actorId: u.id, action: 'COMPANY_MFA_FAILED' } });
      throw new UnauthorizedException('Incorrect code. Check the latest code and try again.');
    }
    await consumeChallenge(db, c);
    if (authenticator?.state === 'active') {
      if (step !== null) {
        const claimed = await db.user.updateMany({ where: { id: u.id, totp: u.totp, lastStep: { lt: step } }, data: { lastStep: step } });
        if (!claimed.count) throw fail();
      }
      await db.rateBucket.deleteMany({ where: { key: totpLockKey(u.id) } });
    } else if (!backup) await checkMode(c);
    const codes =
      !recovery.length || (backup && recovery.length === 1)
        ? Array.from({ length: authenticator?.state === 'active' ? 10 : 8 }, () => randomBytes(8).toString('hex'))
        : undefined;
    if (codes || backup) {
      const updated = await db.user.updateMany({
        where: { id: u.id, passwordHash: u.passwordHash, recovery: u.recovery, mobile: u.mobile },
        data: {
          recovery: JSON.stringify(codes ? codes.map(hash) : recovery.filter((v) => v !== hash(code))),
        },
      });
      if (!updated.count) throw fail();
    }
    return { ...(await start(req, res, u, c.tenantId, c.role, true)), codes };
  }
  @Post('totp/setup')
  @HttpCode(200)
  async setupTotp(@Req() req: Request) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM' && actor.role !== 'ADMIN' && actor.role !== 'PARTNER') throw new ForbiddenException();
    const user = await db.user.findUniqueOrThrow({ where: { id: actor.userId } });
    if (storedTotp(user.totp)?.state === 'active')
      throw new BadRequestException('Authenticator is already active. Use a verified reset before replacing it.');
    const secret = createTotpSecret();
    const pending = saveTotpSecret('pending', secret);
    const updated = await db.user.updateMany({ where: { id: user.id, totp: user.totp }, data: { totp: pending } });
    if (!updated.count) throw fail();
    const scope = actor.tenantId ? actor.tenantId : actor.role === 'PARTNER' ? 'partner' : 'owner';
    const label = `${scope}:${user.email || actor.name}`;
    return { secret, uri: totpFor(secret, label).toString() };
  }
  @Post('totp/recover')
  @HttpCode(200)
  async recoverOwnerTotp(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM') throw new ForbiddenException();
    const x = read(z.strictObject({
      password: z.string().min(1).max(128),
      recoveryCode: z.string().trim().regex(/^[a-f0-9]{16}$/i),
    }), body);
    const release = await reserveLogin(db, req.ip || 'local', 'owner-totp-recovery:' + actor.userId, true);
    const user = await db.user.findUniqueOrThrow({ where: { id: actor.userId } });
    if (!user.platformOwner || storedTotp(user.totp)?.state !== 'active' ||
        !await verifyPassword(x.password, user.passwordHash) ||
        !JSON.parse(user.recovery || '[]').includes(hash(x.recoveryCode.toLowerCase())))
      throw fail();
    const bridge = randomBytes(8).toString('hex');
    await db.$transaction(async tx => {
      const changed = await tx.user.updateMany({
        where: { id: user.id, passwordHash: user.passwordHash, totp: user.totp, recovery: user.recovery },
        data: { totp: null, recovery: JSON.stringify([hash(bridge)]), lastStep: 0, totpResetRequired: true },
      });
      if (!changed.count) throw fail();
      await tx.loginSession.deleteMany({ where: { userId: user.id, id: { not: actor.sid } } });
      await tx.authChallenge.deleteMany({ where: { userId: user.id } });
      await tx.rateBucket.deleteMany({ where: { key: totpLockKey(user.id) } });
      await tx.companyAuditEvent.create({ data: { actorId: user.id, action: 'OWNER_AUTHENTICATOR_RECOVERY' } });
    });
    await release();
    return { bridgeCode: bridge };
  }
  @Post('totp/confirm')
  @HttpCode(200)
  async confirmTotp(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    if (actor.role !== 'PLATFORM' && actor.role !== 'ADMIN' && actor.role !== 'PARTNER') throw new ForbiddenException();
    const { code } = read(z.strictObject({ code: z.string().regex(/^\d{6}$/) }), body);
    const user = await db.user.findUniqueOrThrow({ where: { id: actor.userId } });
    const pending = storedTotp(user.totp);
    if (pending?.state !== 'pending') throw new BadRequestException('Start authenticator setup again.');
    if (await totpLocked(user.id)) throw fail();
    const secret = readTotpSecret(pending);
    const step = matchingTotpStep(secret, code);
    if (step === null) {
      await totpFailed(user, actor.tenantId);
      throw new UnauthorizedException('Incorrect authenticator code. Check the current code and try again.');
    }
    const codes = Array.from({ length: 10 }, () => randomBytes(8).toString('hex'));
    await db.$transaction(async tx => {
      const changed = await tx.user.updateMany({ where: { id: user.id, totp: user.totp }, data: {
        totp: saveTotpSecret('active', secret), lastStep: step, recovery: JSON.stringify(codes.map(hash)), totpResetRequired: false,
      } });
      if (!changed.count) throw fail();
      await tx.loginSession.deleteMany({ where: { userId: user.id, role: { startsWith: 'TRUST_' } } });
      await tx.rateBucket.deleteMany({ where: { key: totpLockKey(user.id) } });
      if (actor.tenantId) await tx.auditEvent.create({ data: { tenantId: actor.tenantId, actorId: user.id, action: 'AUTHENTICATOR_ENABLED' } });
      else await tx.companyAuditEvent.create({ data: { actorId: user.id, action: 'AUTHENTICATOR_ENABLED' } });
    });
    return { codes };
  }
  @Post('password/change')
  @HttpCode(200)
  async changePassword(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req);
    const x = read(
      z.strictObject({
        current: z.string().min(1).max(128),
        password: z
          .string()
          .min(12)
          .max(128)
          .refine((v) => !!v.trim()),
        totpCode: z.string().regex(/^\d{6}$/).optional(),
      }),
      body,
    );
    const release = await reserveLogin(db, req.ip || 'local', 'password:' + a.userId);
    const user = await db.user.findUniqueOrThrow({ where: { id: a.userId } });
    if (!(await verifyPassword(x.current, user.passwordHash)))
      throw new UnauthorizedException('Current password is incorrect.');
    await release();
    if (x.current === x.password) throw new BadRequestException('Choose a different password.');
    const authenticator = storedTotp(user.totp);
    let step: number | null = null;
    if (authenticator?.state === 'active') {
      if (await totpLocked(user.id)) throw fail();
      step = x.totpCode ? matchingTotpStep(readTotpSecret(authenticator), x.totpCode, user.lastStep) : null;
      if (step === null) {
        await totpFailed(user, a.tenantId);
        throw new UnauthorizedException('Enter a fresh authenticator code to change the password.');
      }
    }
    const next = await passwordHash(x.password);
    await db.$transaction(async (tx) => {
      const changed = await tx.user.updateMany({
        where: {
          id: a.userId,
          passwordHash: user.passwordHash,
          ...(step !== null ? { totp: user.totp, lastStep: { lt: step } } : {}),
          pending: false,
          sessions: { some: { id: a.sid, expires: { gt: new Date() } } },
        },
        data: { passwordHash: next, ...(step !== null ? { lastStep: step } : {}) },
      });
      if (!changed.count) throw fail();
      if (step !== null) await tx.rateBucket.deleteMany({ where: { key: totpLockKey(user.id) } });
      await tx.loginSession.deleteMany({ where: { userId: a.userId, id: { not: a.sid } } });
      await tx.authChallenge.deleteMany({ where: { userId: a.userId } });
      if (!a.tenantId) await tx.companyAuditEvent.create({ data: { actorId: a.userId, action: 'ACCOUNT_PASSWORD_CHANGED' } });
      if (a.tenantId)
        await tx.auditEvent.create({
          data: { tenantId: a.tenantId, actorId: a.userId, action: 'ACCOUNT_PASSWORD_CHANGED' },
        });
    });
    return { ok: true };
  }
  @Post('otp')
  @HttpCode(200)
  async otp(@Req() req: Request, @Body() body: unknown) {
    const x = read(z.strictObject({ ...account, mobile, kind: z.enum(['activate', 'reset']) }), body);
    await reserveLogin(db, req.ip || 'local', 'otp:' + x.mobile);
    const u = await find(x.academy, x.identifier);
    if (x.kind === 'activate' && u?.memberships[0]?.role === 'ADMIN') throw fail();
    const needsPassword = u?.pending || u?.passwordHash === 'awaiting-setup';
    if (!u || u.mobile !== x.mobile || (x.kind === 'activate' ? !needsPassword : !u.verified || needsPassword))
      throw new BadRequestException(
        'Check your academy, registered mobile, account and activation status.',
      );
    const tenantId = u.memberships[0]?.tenantId || null;
    if (tenantId && ['STUDENT', 'PARENT', 'FACULTY'].includes(u.memberships[0].role)) {
      const key = authDigest('password-otp', tenantId, u.id, x.kind);
      const now = new Date();
      const until = new Date(now.getTime() + 60000);
      await db.$transaction(async tx => {
        await tx.$executeRaw`INSERT INTO RateBucket (\`key\`, \`count\`, \`until\`) VALUES (${key}, 1, ${until})
          ON DUPLICATE KEY UPDATE \`count\` = IF(\`until\` <= ${now}, 1, \`count\` + 1),
          \`until\` = IF(\`until\` <= ${now}, ${until}, \`until\`)`;
        const row = await tx.rateBucket.findUniqueOrThrow({ where: { key } });
        if (row.count > 1) throw new HttpException('Wait a minute before requesting another code.', 429);
      });
    }
    return challenge(
      {
        kind: x.kind,
        user: u,
        role: '',
        tenantId,
        studentVersion: u.memberships[0]?.student?.statusVersion,
      },
      x.mobile,
    );
  }
  @Post('bind')
  @HttpCode(200)
  async bind(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req);
    const x = read(z.strictObject({ mobile, password: z.string().max(128) }), body);
    await reserveLogin(db, req.ip || 'local', 'bind:' + a.userId);
    const user = await db.user.findUniqueOrThrow({ where: { id: a.userId } });
    if (!(await verifyPassword(x.password, user.passwordHash))) throw fail();
    return challenge({ kind: 'bind', sid: a.sid, user, role: a.role, tenantId: a.tenantId }, x.mobile);
  }
  @Post('confirm')
  @HttpCode(200)
  async confirm(@Req() req: Request, @Body() body: unknown) {
    const x = read(
      z.strictObject({
        ticket: z.string(),
        code: z.string().regex(/^\d{6}$/),
        password: z.string().min(12).max(128).optional(),
      }),
      body,
    );
    const c = await attemptChallenge(db, x.ticket);
    if (c.kind === 'mfa' || !matchesChallenge(c, x.code))
      throw new UnauthorizedException('Incorrect code. Check the latest code and try again.');
    await checkMode(c);
    if (c.kind === 'bind') {
      if ((await auth(req)).sid !== c.sid) throw fail();
    } else if (!x.password) throw new BadRequestException();
    if (c.kind === 'admin_setup' && (!c.sid || !c.tenantId)) throw fail();
    const u = c.user,
      password = c.kind === 'bind' ? undefined : await passwordHash(x.password!);
    await db.$transaction(async (tx) => {
      if (c.tenantId) {
        const rows = await tx.$queryRaw<{id:string}[]>`SELECT id FROM Tenant WHERE id=${c.tenantId} AND active=TRUE FOR UPDATE`;
        if (!rows.length) throw fail();
      }
      await consumeChallenge(tx, c);
      if (c.kind === 'admin_setup') {
        const token = await tx.academyAdminSetup.updateMany({where:{id:c.sid!, userId:u.id,
          tenantId:c.tenantId!, consumedAt:null, expiresAt:{gt:new Date()}},data:{consumedAt:new Date()}});
        if (!token.count) throw fail();
      }
      const r = await tx.user.updateMany({
        where: {
          id: u.id,
          mobile: u.mobile,
          passwordHash: u.passwordHash,
          pending: u.pending,
          verified: u.verified,
          ...(c.studentVersion === null
            ? {}
            : {
                memberships: {
                  some: {
                    tenantId: c.tenantId!,
                    student: { is: { statusVersion: c.studentVersion, deactivatedAt: null } },
                  },
                },
              }),
        },
        data: { mobile: c.phone, verified: true, mobileVerifiedAt: new Date(), pending: false, passwordHash: password },
      });
      if (!r.count) throw fail();
      await tx.loginSession.deleteMany({
        where: { userId: u.id, id: c.sid ? { not: c.sid } : undefined },
      });
      if (c.tenantId)
        await tx.auditEvent.create({
          data: { actorId: u.id, tenantId: c.tenantId, action: 'ACCOUNT_' + c.kind.toUpperCase() },
        });
    });
    return { ok: true };
  }
  private async smsAdmin(req: Request) {
    const a = await auth(req);
    if (a.role !== 'ADMIN' || !a.tenantId) throw new ForbiddenException();
    return { tenantId: a.tenantId, actorId: a.userId };
  }
  @Get('sms') async sms(@Req() req: Request) {
    const { tenantId } = await this.smsAdmin(req);
    const config = await configuration(db, tenantId);
    const logs = await db.auditEvent.findMany({
      where: { tenantId, action: { startsWith: 'SMS_' } },
      select: { action: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });
    return {
      mode: config.mode,
      vendor: config.mode === 'live' ? config.vendor : null,
      local: await demoAllowed(db, tenantId),
      logs,
    };
  }
  @Post('sms')
  @HttpCode(200)
  async configure(@Req() req: Request, @Body() body: unknown) {
    const { tenantId, actorId } = await this.smsAdmin(req);
    const config = read(configSchema, body);
    if (config.mode === 'live') {
      const user = await db.user.findUniqueOrThrow({ where: { id: actorId } });
      if ((!user.verified || !user.mobile) && (await demoAllowed(db, tenantId)))
        throw new BadRequestException(
          'Verify your mobile under Account security before switching to live SMS.',
        );
    }
    const saved = await saveSms(db, tenantId, actorId, config);
    await db.loginSession.deleteMany({ where: { tenantId, role: { startsWith: 'TRUST_' } } });
    return saved;
  }
  @Post('sms/test')
  @HttpCode(200)
  async testSms(@Req() req: Request, @Body() body: unknown) {
    const { tenantId, actorId } = await this.smsAdmin(req);
    const x = read(z.strictObject({ mobile, confirm: z.literal(true) }), body);
    await deliver(db, tenantId, actorId, 'test', x.mobile, freshCode());
    return { ok: true };
  }
  @Post('logout')
  @HttpCode(200)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await db.loginSession.deleteMany({ where: { digest: digest(req) } });
    res.clearCookie(cookie, opts);
    res.clearCookie(companyCookie, { ...opts, sameSite: 'strict' });
    return { ok: true };
  }
  @Get('devices') async devices(@Req() req: Request) {
    const a = await auth(req);
    const u = await db.user.findUniqueOrThrow({ where: { id: a.userId } });
    const devices = await db.loginSession.findMany({
      where: { userId: a.userId, expires: { gt: new Date() } },
      select: { id: true, device: true, createdAt: true, role: true },
      orderBy: { createdAt: 'desc' },
    });
    return {
      devices,
      current: a.sid,
      roles: a.roles,
      role: a.role,
      mobile: u.verified ? u.mobile?.slice(-4) : null,
      authenticatorEnabled: storedTotp(u.totp)?.state === 'active',
    };
  }
  @Post('revoke')
  @HttpCode(200)
  async revoke(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req),
      { id } = read(z.strictObject({ id: z.string().min(1) }), body);
    await db.loginSession.deleteMany({
      where: { userId: a.userId, id: id === 'others' ? { not: a.sid } : id },
    });
    return { ok: true };
  }
  @Post('switch')
  @HttpCode(200)
  async change(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req),
      { role } = read(z.strictObject({ role: z.nativeEnum(Role) }), body);
    if (!a.roles.includes(role)) throw new ForbiddenException();
    await db.loginSession.update({ where: { id: a.sid }, data: { role } });
    return { ok: true };
  }
  @Post('grant')
  @HttpCode(200)
  async grant(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req);
    if (a.role !== 'ADMIN' || !a.tenantId) throw new ForbiddenException();
    const { identifier, role, enable } = read(
      z.strictObject({
        identifier: account.identifier,
        role: z.enum(['FACULTY', 'PARENT']),
        enable: z.boolean(),
      }),
      body,
    );
    const identity = await db.publicIdentity.findFirst({
      where: {
        tenantId: a.tenantId,
        code: identifier,
        member: { is: { NOT: { student: { is: { deactivatedAt: { not: null } } } } } },
      },
      include: { member: true },
    });
    if (!identity?.member || identity.member.role === role)
      throw new BadRequestException('Check the user ID and primary role.');
    const memberId = identity.member.id,
      tenantId = a.tenantId;
    await db.$transaction(async (tx) => {
      if (enable)
        await tx.extraRole.upsert({
          where: { memberId_role: { memberId, role } },
          create: { memberId, role },
          update: {},
        });
      else {
        if (role === 'FACULTY') {
          await lockCalendar(tx, tenantId);
          const on = todayIST();
          await tx.weeklyLesson.updateMany({
            where: {
              tenantId,
              memberId,
              lastDate: { gte: on },
              OR: [{ stoppedOn: null }, { stoppedOn: { gt: on } }],
            },
            data: { stoppedOn: on },
          });
        }
        await tx.extraRole.deleteMany({ where: { memberId, role } });
        await tx.loginSession.deleteMany({ where: { tenantId, userId: identity.member!.userId, role } });
      }
      await tx.auditEvent.create({
        data: {
          tenantId,
          actorId: a.userId,
          action: (enable ? 'GRANT_' : 'REMOVE_') + role + '_' + identifier,
        },
      });
    });
    return { ok: true };
  }
}
