import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  Post,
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
import { passwordHash, verifyPassword, reserveLogin } from './security';
import { attemptChallenge, consumeChallenge, issueChallenge, matchesChallenge } from './auth-challenges';
import { validate as read } from './validation';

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
const digest = (req: Request) => hash(String(req.cookies?.[cookie] || ''));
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
  const phone = mobile.safeParse(id);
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
  role: Role | 'PLATFORM';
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
  const base = { userId: s.userId, name: s.user.name, sid: s.id, tenantId: s.tenantId };
  if (!s.tenantId && s.role === 'PLATFORM' && s.user.platformOwner && s.id.startsWith('otp-'))
    return { ...base, role: 'PLATFORM', memberId: null, roles: ['PLATFORM'] };
  if (!s.tenantId) throw fail();
  const m = await db.membership.findUnique({
    where: { tenant: { active: true }, disabledAt: null, tenantId_userId: { tenantId: s.tenantId, userId: s.userId } },
    include: { grants: true, student: { select: { deactivatedAt: true } } },
  });
  if (!m || m.student?.deactivatedAt || (m.role === 'ADMIN' && !s.id.startsWith('otp-'))) throw fail();
  const roles = [m.role, ...m.grants.map((g) => g.role).filter((r) => r !== 'ADMIN')];
  const role = roles.find((r) => r === s.role);
  if (!role) throw fail();
  return { ...base, memberId: m.id, role, roles };
}
type Challenge = {
  kind: 'activate' | 'reset' | 'bind' | 'mfa';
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
  return { ticket, ...delivery, last4: mockCode ? undefined : phone.slice(-4) };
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
  const browser = remember && user.verified && user.mobile ? token() : undefined;
  await db.$transaction(async (tx) => {
    if (tenantId) {
      const rows = await tx.$queryRaw<{id:string}[]>`SELECT id FROM Tenant WHERE id = ${tenantId} AND active = TRUE FOR UPDATE`;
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
        expires: new Date(Date.now() + 7200000),
      },
    });
  });
  res.cookie(cookie, raw, { ...opts, maxAge: 7200000 });
  if (browser) res.cookie(trustCookie, browser, { ...opts, maxAge: trustLifetime });
  return { ok: true };
}
@Controller()
export class Access {
  @Get('activation/pending')
  async pendingActivation(@Req() req: Request) {
    const a = await auth(req);
    if (a.role !== 'ADMIN' || !a.tenantId) throw new ForbiddenException();
    const tenant = await db.tenant.findUniqueOrThrow({ where: { id: a.tenantId }, select: { slug: true } });
    const members = await db.membership.findMany({
      where: { tenantId: a.tenantId, role: { in: ['STUDENT', 'PARENT'] }, user: { pending: true } },
      select: {
        role: true,
        user: { select: { name: true, mobile: true } },
        identities: { select: { code: true }, take: 1 },
      },
      orderBy: { user: { name: 'asc' } },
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
    const id = x.identifier || x.email!,
      release = await reserveLogin(db, req.ip || 'local', id.toLowerCase());
    const u = await find(x.academy, id);
    if (!(await verifyPassword(x.password, u?.passwordHash)) || !u || u.pending) throw fail();
    await release();
    const m = u.memberships[0],
      role = m ? m.role : 'PLATFORM',
      tenantId = m?.tenantId || null;
    if (!m && !(x.academy === 'platform' && u.platformOwner)) throw fail();
    if (role === 'ADMIN' || role === 'PLATFORM') {
      if (await remembered(req, u, tenantId, role)) return start(req, res, u, tenantId, role, true);
      const data = { kind: 'mfa' as const, user: u, role, tenantId };
      const canRecover = !!u.recovery && u.recovery !== '[]';
      try {
        const sent = await challenge(data, u.verified && u.mobile ? u.mobile : '');
        return { ...sent, canRecover, canRemember: !!(u.verified && u.mobile) };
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
    const { ticket, code, remember } = read(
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
    const recovery: string[] = JSON.parse(u.recovery || '[]');
    const backup = recovery.includes(hash(code));
    if (!backup && !matchesChallenge(c, code))
      throw new UnauthorizedException('Incorrect code. Check the latest code and try again.');
    await consumeChallenge(db, c);
    if (!backup) await checkMode(c);
    const codes =
      !recovery.length || (backup && recovery.length === 1)
        ? Array.from({ length: 8 }, () => randomBytes(8).toString('hex'))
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
    const trust = remember && !backup && c.phone === u.mobile ? (c.mock ? 'DEMO' : 'SMS') : undefined;
    return { ...(await start(req, res, u, c.tenantId, c.role, true, trust)), codes };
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
      }),
      body,
    );
    const release = await reserveLogin(db, req.ip || 'local', 'password:' + a.userId);
    const user = await db.user.findUniqueOrThrow({ where: { id: a.userId } });
    if (!(await verifyPassword(x.current, user.passwordHash)))
      throw new UnauthorizedException('Current password is incorrect.');
    await release();
    if (x.current === x.password) throw new BadRequestException('Choose a different password.');
    const next = await passwordHash(x.password);
    await db.$transaction(async (tx) => {
      const changed = await tx.user.updateMany({
        where: {
          id: a.userId,
          passwordHash: user.passwordHash,
          pending: false,
          sessions: { some: { id: a.sid, expires: { gt: new Date() } } },
        },
        data: { passwordHash: next },
      });
      if (!changed.count) throw fail();
      await tx.loginSession.deleteMany({ where: { userId: a.userId, id: { not: a.sid } } });
      await tx.authChallenge.deleteMany({ where: { userId: a.userId } });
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
    if (!u || u.mobile !== x.mobile || (x.kind === 'activate' ? !u.pending : !u.verified || u.pending))
      throw new BadRequestException(
        'Check your academy, registered mobile, account and activation status.',
      );
    const tenantId = u.memberships[0]?.tenantId || null;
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
    const u = c.user,
      password = c.kind === 'bind' ? undefined : await passwordHash(x.password!);
    await db.$transaction(async (tx) => {
      if (c.tenantId) {
        const rows = await tx.$queryRaw<{id:string}[]>`SELECT id FROM Tenant WHERE id=${c.tenantId} AND active=TRUE FOR UPDATE`;
        if (!rows.length) throw fail();
      }
      await consumeChallenge(tx, c);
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
