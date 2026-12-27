import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { demoAcademySlugs, reserveLogin } from './security';
import { PublicServiceError } from './error-handling';

const provider = 'SMS OTP';
const secret = z
  .string()
  .trim()
  .regex(/^[a-zA-Z0-9_-]{8,256}$/, 'Check the provider key.');
export const smsSchema = z.discriminatedUnion('mode', [
  z.strictObject({ mode: z.literal('development') }),
  z.strictObject({ mode: z.literal('off') }),
  z.strictObject({
    mode: z.literal('live'),
    vendor: z.literal('MSG91'),
    key: secret,
    template: z
      .string()
      .trim()
      .regex(/^[a-zA-Z0-9_-]{5,100}$/, 'Check the OTP template ID.'),
  }),
]);
// Both live routes accept only their own provider fields.
export const configSchema = z.union([
  smsSchema,
  z.strictObject({ mode: z.literal('live'), vendor: z.literal('2Factor'), key: secret }),
]);
type Config = z.infer<typeof configSchema>;
export const local = () =>
  ['development', 'test'].includes(process.env.NODE_ENV || '') &&
  /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(process.env.APP_ORIGIN || '');
const key = () => Buffer.from(process.env.INTEGRATION_KEY!, 'hex');
const aad = (id: string) => Buffer.from(provider + ':' + id);
export function pack(id: string, config: Config) {
  const iv = randomBytes(12),
    cipher = createCipheriv('aes-256-gcm', key(), iv);
  cipher.setAAD(aad(id));
  const bytes = Buffer.concat([cipher.update(JSON.stringify(config)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64');
}
export function unpack(id: string, value: string) {
  const data = Buffer.from(value, 'base64'),
    cipher = createDecipheriv('aes-256-gcm', key(), data.subarray(0, 12));
  cipher.setAAD(aad(id));
  cipher.setAuthTag(data.subarray(12, 28));
  return configSchema.parse(
    JSON.parse(Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString()),
  );
}
export async function demoAllowed(db: PrismaClient, tenantId: string | null) {
  if (!local() || process.env.LOCAL_DEMO_OTP !== 'true') return false;
  if (!tenantId) return !process.env.PLATFORM_2FACTOR_KEY;
  const tenant = await db.tenant.findUnique({ where: { id: tenantId }, select: { slug: true } });
  if (!tenant || !(demoAcademySlugs.includes(tenant.slug) ||
    (process.env.NODE_ENV === 'test' && ['third', 'fourth'].includes(tenant.slug)))) return false;
  return !(await db.auditEvent.findFirst({
    where: { tenantId, action: { in: ['SMS_CONFIG_2Factor', 'SMS_CONFIG_MSG91'] } },
    select: { id: true },
  }));
}
export async function configuration(db: PrismaClient, tenantId: string | null): Promise<Config> {
  const row =
    tenantId &&
    (await db.integration.findUnique({ where: { tenantId_provider: { tenantId, provider } } }));
  if (!tenantId && process.env.PLATFORM_2FACTOR_KEY) {
    return configSchema.parse({
      mode: 'live',
      vendor: '2Factor',
      key: process.env.PLATFORM_2FACTOR_KEY,
    });
  }
  if (!row) return { mode: (await demoAllowed(db, tenantId)) ? 'development' : 'off' };
  try {
    return unpack(tenantId!, row.encryptedConfig);
  } catch {
    throw new PublicServiceError('smsConfiguration');
  }
}
export async function saveSms(db: PrismaClient, tenantId: string, actorId: string, config: Config) {
  if (config.mode === 'live' && config.vendor !== '2Factor')
    throw new BadRequestException('Use 2Factor for SMS.');
  if (config.mode === 'development' && !(await demoAllowed(db, tenantId)))
    throw new BadRequestException('Development mode is unavailable.');
  const label = config.mode === 'live' ? config.vendor : config.mode;
  const data = { label, encryptedConfig: pack(tenantId, config) };
  await db.$transaction([
    db.integration.upsert({
      where: { tenantId_provider: { tenantId, provider } },
      create: { tenantId, provider, ...data },
      update: data,
    }),
    db.auditEvent.create({ data: { tenantId, actorId, action: 'SMS_CONFIG_' + label } }),
    db.authChallenge.deleteMany({ where: { tenantId } }),
  ]);
  return { ok: true };
}
type Live = Extract<Config, { mode: 'live' }>;
export async function sendSms(config: Live, phone: string, otp: string, request: typeof fetch = fetch) {
  const headers: Record<string, string> = {};
  let url: string;
  if (config.vendor === 'MSG91') {
    headers.authkey = config.key;
    headers['content-type'] = 'application/json';
    const params = new URLSearchParams({
      template_id: config.template,
      mobile: '91' + phone,
      otp,
      otp_length: '6',
      otp_expiry: '5',
    });
    url = 'https://control.msg91.com/api/v5/otp?' + params;
  } else url = 'https://2factor.in/API/V1/' + config.key + '/SMS/' + phone + '/' + otp;
  // URLs contain sensitive data. Never propagate underlying client errors or redirect.
  try {
    const response = await request(url, {
      method: 'POST',
      headers,
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return false;
    const body = (await response.json()) as { type?: string; Status?: string; Details?: string };
    return config.vendor === 'MSG91'
      ? body.type === 'success'
      : body.Status === 'Success' && !!body.Details;
  } catch {
    return false;
  }
}
export async function deliver(
  db: PrismaClient,
  tenantId: string | null,
  actorId: string,
  kind: string,
  phone: string,
  code: string,
) {
  const config = await configuration(db, tenantId);
  if (config.mode === 'development' && kind !== 'test' && (await demoAllowed(db, tenantId))) {
    if (
      !tenantId &&
      !(await db.user.findFirst({
        where: { id: actorId, email: 'owner@cohortos.test', platformOwner: true },
      }))
    )
      throw new ServiceUnavailableException();
    return { mockCode: '123456' };
  }
  if (config.mode !== 'live' || config.vendor !== '2Factor')
    throw new PublicServiceError('smsNotConfigured');
  if (!phone)
    throw new PublicServiceError('verifiedMobileRequired');
  await reserveLogin(db, 'sms:' + tenantId, phone);
  const action = 'SMS_' + config.vendor + '_' + kind + '_';
  const log =
    tenantId &&
    (await db.auditEvent.create({ data: { tenantId, actorId, action: action + 'PENDING' } }));
  const accepted = await sendSms(config, phone, code);
  if (log)
    await db.auditEvent.update({
      where: { id: log.id },
      data: { action: action + (accepted ? 'ACCEPTED' : 'UNCONFIRMED') },
    });
  if (!accepted)
    throw new PublicServiceError('smsUnconfirmed');
  return {};
}
