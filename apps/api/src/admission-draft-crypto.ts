import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

function key() {
  const value = process.env.INTEGRATION_KEY;
  if (!value || !/^[0-9a-fA-F]{64}$/.test(value)) throw Error('Draft encryption key is unavailable.');
  return Buffer.from(value, 'hex');
}
const aad = (tenantId: string, requestId: string) => Buffer.from(`admission-draft:${tenantId}:${requestId}`);
export function sealDraft(tenantId: string, requestId: string, draft: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  cipher.setAAD(aad(tenantId, requestId));
  const body = Buffer.concat([cipher.update(JSON.stringify(draft), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString('base64');
}
export function openDraft(tenantId: string, requestId: string, encrypted: string) {
  const bytes = Buffer.from(encrypted, 'base64');
  const decipher = createDecipheriv('aes-256-gcm', key(), bytes.subarray(0, 12));
  decipher.setAAD(aad(tenantId, requestId));
  decipher.setAuthTag(bytes.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString()) as Record<string, unknown>;
}
