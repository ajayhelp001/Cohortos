import { HttpException } from '@nestjs/common';
import { createHmac, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { PrismaClient, Prisma } from '@prisma/client';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const dummy = '0'.repeat(32) + ':' + '0'.repeat(128);
export const demoAcademySlugs = ['demo', 'apex'];

// Preserve the existing salt and digest format during the password migration.
export async function passwordHash(password: string) {
  const salt = randomBytes(16).toString('hex');
  const digest = (await derive(password, salt, 64)) as Buffer;
  return salt + ':' + digest.toString('hex');
}

export async function verifyPassword(password: string, encoded?: string) {
  const valid = !!encoded && /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(encoded);
  const [salt, digest] = (valid ? encoded! : dummy).split(':');
  const candidate = (await derive(password, salt, 64)) as Buffer;
  return timingSafeEqual(candidate, Buffer.from(digest, 'hex')) && valid;
}

export function approvedOrigin(raw: string | undefined, production: boolean) {
  const url = raw ? new URL(raw) : null;
  if (
    !url ||
    url.origin !== raw ||
    !['http:', 'https:'].includes(url.protocol) ||
    (production && url.protocol !== 'https:')
  ) {
    throw Error('Set APP_ORIGIN to the exact web origin. Production requires HTTPS.');
  }
  return url.origin;
}

export function authDigest(purpose: string, ...values: unknown[]) {
  return createHmac('sha256', process.env.JWT_SECRET!).update(JSON.stringify([purpose, ...values])).digest('hex');
}

const windowMs = 600000;
function reject(): never {
  throw new HttpException('Too many sign-in attempts. Please wait ten minutes.', 429);
}

// Count in-flight requests before hashing. Keep successful logins out of failure budgets.
export async function reserveLogin(db: PrismaClient, ip: string, identifier: string, company = false) {
  const network = authDigest(company ? 'company-rate-ip' : 'rate-ip', ip);
  const identity = authDigest(company ? 'company-rate-identity' : 'rate-identity', ip, identifier);
  const now = new Date();
  const until = new Date(now.getTime() + windowMs);
  async function reserve(tx: Prisma.TransactionClient, key: string, limit: number) {
    // The unique key serializes all increments, even across API processes.
    await tx.$executeRaw`INSERT INTO RateBucket (\`key\`, \`count\`, \`until\`) VALUES (${key}, 1, ${until})
      ON DUPLICATE KEY UPDATE \`count\` = IF(\`until\` <= ${now}, 1, \`count\` + 1),
      \`until\` = IF(\`until\` <= ${now}, ${until}, \`until\`)`;
    const row = await tx.rateBucket.findUniqueOrThrow({ where: { key } });
    if (row.count > limit) reject();
    return row;
  }
  const rows = await db.$transaction(async (tx) => [
    await reserve(tx, network, company ? 20 : 120),
    await reserve(tx, identity, company ? 5 : 12),
  ]);
  let released = false;
  return async () => {
    if (released) return;
    released = true;
    await db.$transaction(async (tx) => {
      for (const row of rows) {
        await tx.rateBucket.updateMany({
          where: { key: row.key, until: row.until, count: { gt: 0 } },
          data: { count: { decrement: 1 } },
        });
      }
    });
  };
}
