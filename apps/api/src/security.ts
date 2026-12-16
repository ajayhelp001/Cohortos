import { HttpException } from '@nestjs/common';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const dummy = '0'.repeat(32) + ':' + '0'.repeat(128);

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

type Counter = { count: number; until: number };
const attempts = new Map<string, Counter>();
const windowMs = 600000;
function reject(): never {
  throw new HttpException('Too many sign-in attempts. Please wait ten minutes.', 429);
}

// Count in-flight requests before hashing. Keep successful logins out of failure budgets.
export function reserveLogin(ip: string, email: string) {
  const now = Date.now();
  if (attempts.size >= 10000) {
    for (const [id, entry] of attempts) if (entry.until <= now) attempts.delete(id);
    if (attempts.size >= 10000) reject();
  }
  function bucket(id: string) {
    let entry = attempts.get(id);
    if (!entry || entry.until <= now) {
      entry = { count: 0, until: now + windowMs };
      attempts.set(id, entry);
    }
    return entry;
  }
  const network = bucket('ip:' + ip);
  if (network.count >= 120) reject();
  const identity = bucket('user:' + ip + ':' + email);
  if (identity.count >= 12) reject();
  network.count++;
  identity.count++;
  return () => {
    network.count--;
    identity.count--;
    const id = 'user:' + ip + ':' + email;
    if (!identity.count && attempts.get(id) === identity) attempts.delete(id);
  };
}
