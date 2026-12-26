import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Secret, TOTP } from 'otpauth';

type Stored = { state: 'pending' | 'active'; ciphertext: string };
const key = () => Buffer.from(process.env.INTEGRATION_KEY || '', 'hex');

function encrypt(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}
function decrypt(value: string) {
  const data = Buffer.from(value, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key(), data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString('utf8');
}
export function storedTotp(value: string | null): Stored | null {
  if (!value) return null;
  try {
    const data: unknown = JSON.parse(value);
    if (typeof data === 'object' && data !== null && 'state' in data && 'ciphertext' in data &&
      (data.state === 'pending' || data.state === 'active') && typeof data.ciphertext === 'string')
      return data as Stored;
  } catch { /* Earlier inactive formats are left untouched until the owner enrolls again. */ }
  return null;
}
export function createTotpSecret() {
  return new Secret({ size: 20 }).base32;
}
export function saveTotpSecret(state: Stored['state'], secret: string) {
  return JSON.stringify({ state, ciphertext: encrypt(secret) });
}
export function readTotpSecret(value: Stored) {
  return decrypt(value.ciphertext);
}
export function totpFor(secret: string, label: string) {
  return new TOTP({ issuer: 'CohortOS', label, algorithm: 'SHA1', digits: 6, period: 30,
    secret: Secret.fromBase32(secret) });
}
export function matchingTotpStep(secret: string, token: string, afterCounter = 0): number | null {
  if (!/^\d{6}$/.test(token)) return null;
  const now = Date.now();
  const delta = totpFor(secret, '').validate({ token, timestamp: now, window: 1, afterCounter });
  return delta === null ? null : TOTP.counter({ period: 30, timestamp: now }) + delta;
}
