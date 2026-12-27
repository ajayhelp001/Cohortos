import { UnauthorizedException } from '@nestjs/common';
import type { AuthChallenge, Prisma, PrismaClient, User } from '@prisma/client';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { authDigest } from './security';

type ChallengeInput = {
  kind: 'activate' | 'admin_setup' | 'reset' | 'bind' | 'mfa';
  user: User;
  tenantId: string | null;
  role: string;
  phone?: string;
  mock?: boolean;
  sid?: string;
  studentVersion?: number;
  code?: string;
};

const state = (user: User) => authDigest('challenge-state', user.id, user.passwordHash, user.mobile,
  user.pending, user.verified, user.recovery, user.totp, user.platformOwner);
const ticketId = (ticket: string) => authDigest('challenge-ticket', ticket);
const codeDigest = (id: string, code: string) => authDigest('challenge-code', id, code);
const expired = () => new UnauthorizedException('This code has expired or was already used. Request a new code.');

export async function issueChallenge(db: PrismaClient, input: ChallengeInput) {
  const ticket = randomBytes(32).toString('hex');
  const id = ticketId(ticket);
  const { user, code, ...details } = input;
  await db.$transaction(async (tx) => {
    if (input.tenantId) {
      const tenant = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM Tenant WHERE id=${input.tenantId} AND active=TRUE FOR UPDATE`;
      if (!tenant.length) throw expired();
    }
    await tx.$queryRaw`SELECT id FROM User WHERE id=${user.id} FOR UPDATE`;
    const current = await tx.user.findUnique({ where: { id: user.id } });
    if (!current || state(current) !== state(user)) throw expired();
    await tx.authChallenge.deleteMany({ where: { userId: user.id, kind: input.kind } });
    await tx.authChallenge.create({ data: {
      ...details, id, userId: user.id, stateHash: state(user),
      codeHash: code ? codeDigest(id, code) : null,
      triesLeft: 5, expiresAt: new Date(Date.now() + 300000),
    } });
  });
  return ticket;
}

export async function attemptChallenge(db: PrismaClient, ticket: string) {
  if (!/^[a-f0-9]{64}$/.test(ticket)) throw expired();
  const id = ticketId(ticket);
  const c = await db.$transaction(async (tx) => {
    const updated = await tx.authChallenge.updateMany({
      where: { id, expiresAt: { gt: new Date() }, triesLeft: { gt: 0 } },
      data: { triesLeft: { decrement: 1 } },
    });
    if (!updated.count) throw expired();
    return tx.authChallenge.findUniqueOrThrow({ where: { id }, include: { user: true } });
  });
  if (state(c.user) !== c.stateHash) throw expired();
  return c;
}

export function matchesChallenge(c: AuthChallenge, code: string) {
  return !!c.codeHash && timingSafeEqual(Buffer.from(c.codeHash, 'hex'), Buffer.from(codeDigest(c.id, code), 'hex'));
}

export async function consumeChallenge(db: Prisma.TransactionClient, c: AuthChallenge) {
  const result = await db.authChallenge.deleteMany({ where: { id: c.id, expiresAt: { gt: new Date() } } });
  if (!result.count) throw expired();
}

export async function cleanupAuth(db: PrismaClient) {
  const now = new Date();
  await db.authChallenge.deleteMany({ where: { expiresAt: { lte: now } } });
  await db.registrationDraft.deleteMany({ where: { expiresAt: { lte: now } } });
  await db.rateBucket.deleteMany({ where: { until: { lte: now } } });
}
