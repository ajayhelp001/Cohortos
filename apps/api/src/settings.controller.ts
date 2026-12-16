import { Controller, Post, Patch, Body, Req, Delete, Param } from '@nestjs/common';
import type { Request } from 'express';
import { createCipheriv, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { auth, db } from './access';
import { brand, admin, parse, audit, label } from './controller-utils';
const key = Buffer.from(process.env.INTEGRATION_KEY || '', 'hex');
function encrypt(value: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((x) => x.toString('base64')).join('.');
}
const providers = [
  'Biometric ADMS',
  'Razorpay',
  'Cashfree',
  'Stripe',
  'WhatsApp Cloud API',
  'SMTP',
  'OpenAI',
  'Gemini',
  'Anthropic',
  'Cloudflare R2',
  'AWS S3',
  'OMR / CSV',
] as const;
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const logo = z
  .string()
  .max(600)
  .url()
  .refine((x) => x.startsWith('https://'))
  .nullable();
@Controller()
export class SettingsController {
  @Patch('branding') async updateBrand(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req);
    const tenantId = admin(a);
    const x = parse(
      z.strictObject({
        displayName: label,
        tagline: z.string().max(160),
        primary: hex,
        secondary: hex,
        primaryText: hex.nullish(),
        secondaryText: hex.nullish(),
        logoUrl: logo,
      }),
      body,
    );
    return db.$transaction(async (tx) => {
      const t = await tx.tenant.update({ where: { id: tenantId }, data: x });
      await audit(tx, a, tenantId, 'BRANDING_UPDATED');
      return brand(t);
    });
  }
  @Post('integrations') async integration(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req);
    const tenantId = admin(a);
    const x = parse(
      z.strictObject({
        provider: z.enum(providers),
        label,
        apiKey: z.string().min(1).max(4000),
        apiSecret: z.string().max(4000).optional(),
        environment: z.enum(['sandbox', 'live']),
      }),
      body,
    );
    return db.$transaction(async (tx) => {
      const encryptedConfig = encrypt({
        apiKey: x.apiKey,
        apiSecret: x.apiSecret,
        environment: x.environment,
      });
      const r = await tx.integration.upsert({
        where: { tenantId_provider: { tenantId, provider: x.provider } },
        create: { tenantId, provider: x.provider, label: x.label, encryptedConfig },
        update: { label: x.label, encryptedConfig },
        select: { provider: true, label: true, updatedAt: true },
      });
      await audit(tx, a, tenantId, 'INTEGRATION_CONFIG_SAVED:' + x.provider);
      return r;
    });
  }
  @Delete('integrations/:provider') async removeIntegration(
    @Req() req: Request,
    @Param('provider') provider: string,
  ) {
    const a = await auth(req);
    const tenantId = admin(a);
    parse(z.enum(providers), provider);
    await db.$transaction(async (tx) => {
      await tx.integration.deleteMany({ where: { tenantId, provider } });
      await audit(tx, a, tenantId, 'INTEGRATION_CONFIG_REMOVED:' + provider);
    });
    return { ok: true };
  }
}
