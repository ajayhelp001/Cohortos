import { Controller, Post, Patch, Body, Req, Delete, Param, Get, Put, BadRequestException, ConflictException } from '@nestjs/common';
import type { Request } from 'express';
import { createCipheriv, randomBytes } from 'node:crypto';
import { z } from 'zod';
import { auth, db } from './access';
import { brand, admin, parse, audit, label } from './controller-utils';
import { encryptMailSecret, decryptMailSecret, sendExplicitAcademyTest } from './mail-outbox';
const key = Buffer.from(process.env.INTEGRATION_KEY || '', 'hex');
function encrypt(value: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(JSON.stringify(value), 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), enc].map((x) => x.toString('base64')).join('.');
}
const providers = [
  'Biometric ADMS',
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
  @Get('academy/mail-settings') async academyMailSettings(@Req() req: Request) {
    const tenantId = admin(await auth(req));
    const row = await db.integration.findUnique({ where: { tenantId_provider: { tenantId, provider: 'Brevo SMTP' } } });
    if (!row) return { configured: false, smtpKeySaved: false, smtpLogin: '', senderEmail: '', senderName: '', enabled: false };
    const config = JSON.parse(decryptMailSecret(row.encryptedConfig)) as { smtpLogin: string; smtpKey: string; senderEmail: string; senderName: string };
    const latestTest = await db.mailOutbox.findFirst({ where: { tenantId, template: 'ACADEMY_SMTP_TEST' },
      orderBy: { createdAt: 'desc' }, select: { recipient: true, status: true, lastError: true, createdAt: true, sentAt: true } });
    return { configured: true, smtpKeySaved: !!config.smtpKey, smtpLogin: config.smtpLogin, senderEmail: config.senderEmail,
      senderName: config.senderName, enabled: false, updatedAt: row.updatedAt,
      latestTest,
      testAcceptedAt: 'testAcceptedAt' in config && typeof config.testAcceptedAt === 'string' ? config.testAcceptedAt : null,
      testRecipient: 'testRecipient' in config && typeof config.testRecipient === 'string' ? config.testRecipient : null };
  }
  @Put('academy/mail-settings') async saveAcademyMailSettings(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    const tenantId = admin(actor);
    const x = parse(z.strictObject({ smtpLogin: z.string().trim().min(3).max(254),
      smtpKey: z.string().min(1).max(512).optional(), senderEmail: z.email().max(254),
      senderName: z.string().trim().min(1).max(120) }), body);
    return db.$transaction(async tx => {
      const old = await tx.integration.findUnique({ where: { tenantId_provider: { tenantId, provider: 'Brevo SMTP' } } });
      if (!old && !x.smtpKey) throw new BadRequestException('Enter your Brevo SMTP key.');
      const previous = old ? JSON.parse(decryptMailSecret(old.encryptedConfig)) as {
        smtpKey: string; smtpLogin?: string; senderEmail?: string; senderName?: string;
      } : null;
      const encryptedConfig = encryptMailSecret(JSON.stringify({ smtpLogin: x.smtpLogin, smtpKey: x.smtpKey ?? previous!.smtpKey,
        senderEmail: x.senderEmail.toLowerCase(), senderName: x.senderName }));
      await tx.integration.upsert({ where: { tenantId_provider: { tenantId, provider: 'Brevo SMTP' } },
        create: { tenantId, provider: 'Brevo SMTP', label: 'Brevo SMTP · delivery off', encryptedConfig },
        update: { label: 'Brevo SMTP · delivery off', encryptedConfig } });
      await audit(tx, actor, tenantId, 'ACADEMY_BREVO_SETTINGS_SAVED',
        previous ? { smtpLogin: previous.smtpLogin, senderEmail: previous.senderEmail,
          senderName: previous.senderName } : undefined,
        { smtpLogin: x.smtpLogin, senderEmail: x.senderEmail.toLowerCase(), senderName: x.senderName,
          credentialChanged: !!x.smtpKey });
      return { saved: true, enabled: false };
    });
  }
  @Post('academy/mail-settings/test') async testAcademyMail(@Req() req: Request, @Body() body: unknown) {
    const actor = await auth(req);
    const tenantId = admin(actor);
    if (process.env.NODE_ENV === 'test') throw new ConflictException('External SMTP is disabled in automated tests.');
    const x = parse(z.strictObject({ recipient: z.email().max(254) }), body);
    const row = await db.integration.findUnique({ where: { tenantId_provider: { tenantId, provider: 'Brevo SMTP' } } });
    if (!row) throw new ConflictException('Save academy Brevo settings first.');
    const config = JSON.parse(decryptMailSecret(row.encryptedConfig)) as { smtpLogin: string; smtpKey: string; senderEmail: string; senderName: string };
    const mail = await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM Integration WHERE id=${row.id} AND tenantId=${tenantId} FOR UPDATE`;
      const latest = await tx.integration.findUnique({ where: { id: row.id }, select: { encryptedConfig: true } });
      if (latest?.encryptedConfig !== row.encryptedConfig) throw new ConflictException('Brevo settings changed. Refresh and test again.');
      if (await tx.mailOutbox.count({ where: { tenantId, template: 'ACADEMY_SMTP_TEST',
        createdAt: { gte: new Date(Date.now() - 3600000) } } }) >= 3)
        throw new ConflictException('Three test emails were requested this hour. Try again later.');
      const created = await tx.mailOutbox.create({ data: {
        tenantId, recipient: x.recipient.toLowerCase(), template: 'ACADEMY_SMTP_TEST', deliveryScope: 'LIVE',
        payload: encryptMailSecret('This is a CohortOS academy email test. No account action is required.'),
      } });
      await audit(tx, actor, tenantId, 'ACADEMY_BREVO_TEST_REQUESTED');
      return created;
    });
    const outcome = await sendExplicitAcademyTest(db, mail.id, tenantId);
    if (outcome === 'SENT') {
      await db.$transaction(async tx => {
        const current = await tx.integration.findUnique({ where: { tenantId_provider: { tenantId, provider: 'Brevo SMTP' } } });
        if (!current) return;
        const latest = JSON.parse(decryptMailSecret(current.encryptedConfig)) as typeof config;
        if (latest.smtpLogin !== config.smtpLogin || latest.smtpKey !== config.smtpKey ||
          latest.senderEmail !== config.senderEmail || latest.senderName !== config.senderName) return;
        const updated = { ...latest, testAcceptedAt: new Date().toISOString(), testRecipient: x.recipient.toLowerCase(),
          testEnvironment: process.env.NODE_ENV };
        const changed = await tx.integration.updateMany({ where: { id: row.id, tenantId, encryptedConfig: current.encryptedConfig },
          data: { encryptedConfig: encryptMailSecret(JSON.stringify(updated)) } });
        if (changed.count) await audit(tx, actor, tenantId, 'ACADEMY_BREVO_TEST_ACCEPTED');
      });
      return { status: 'SMTP_ACCEPTED', message: 'Brevo accepted the test. Check the recipient inbox.' };
    }
    const result = await db.mailOutbox.findUnique({ where: { id: mail.id }, select: { lastError: true } });
    return { status: outcome, message: result?.lastError ?? 'The test could not be sent. Check Brevo settings.' };
  }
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
      await tx.$queryRaw`SELECT id FROM Tenant WHERE id=${tenantId} FOR UPDATE`;
      const before = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: {
        displayName: true, tagline: true, primary: true, secondary: true,
        primaryText: true, secondaryText: true, logoUrl: true,
      } });
      const t = await tx.tenant.update({ where: { id: tenantId }, data: x });
      await audit(tx, a, tenantId, 'BRANDING_UPDATED', before, x);
      return brand(t);
    });
  }
  @Post('tuition/gateway')
  async gateway(@Req() req: Request, @Body() body: unknown) {
    const a = await auth(req),
      tenantId = admin(a);
    const secret = z.string().trim().min(1).max(512);
    const x = parse(
      z.discriminatedUnion('gateway', [
        z.strictObject({ gateway: z.literal('Cashfree'), appId: secret, secretKey: secret }),
        z.strictObject({
          gateway: z.literal('Razorpay'),
          keyId: z
            .string()
            .trim()
            .regex(/^rzp_test_[a-zA-Z0-9]+$/),
          keySecret: secret,
          webhookSecret: secret,
        }),
      ]),
      body,
    );
    const provider = 'Tuition sandbox';
    const encryptedConfig = encrypt({ ...x, environment: 'sandbox', tenantId });
    return db.$transaction(async (tx) => {
      const data = { label: x.gateway, encryptedConfig };
      const old = await tx.integration.findUnique({ where: { tenantId_provider: { tenantId, provider } }, select: { label: true } });
      await tx.integration.upsert({
        where: { tenantId_provider: { tenantId, provider } },
        create: { tenantId, provider, ...data },
        update: data,
      });
      await audit(tx, a, tenantId, 'TUITION_SANDBOX_SAVED:' + x.gateway,
        old ? { gateway: old.label } : undefined, { gateway: x.gateway, environment: 'sandbox', credentialChanged: true });
      return { gateway: x.gateway, connected: false };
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
      const old = await tx.integration.findUnique({ where: { tenantId_provider: { tenantId, provider: x.provider } },
        select: { label: true } });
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
      await audit(tx, a, tenantId, 'INTEGRATION_CONFIG_SAVED:' + x.provider,
        old ? { label: old.label } : undefined,
        { label: x.label, environment: x.environment, credentialChanged: true });
      return r;
    });
  }
  @Delete('integrations/:provider') async removeIntegration(
    @Req() req: Request,
    @Param('provider') provider: string,
  ) {
    const a = await auth(req);
    const tenantId = admin(a);
    parse(z.enum([...providers, 'Tuition sandbox', 'Cashfree', 'Razorpay', 'Stripe']), provider);
    await db.$transaction(async (tx) => {
      const old = await tx.integration.findUnique({ where: { tenantId_provider: { tenantId, provider } },
        select: { label: true } });
      await tx.integration.deleteMany({ where: { tenantId, provider } });
      await audit(tx, a, tenantId, 'INTEGRATION_CONFIG_REMOVED:' + provider,
        old ? { label: old.label } : undefined, { removed: true });
    });
    return { ok: true };
  }
}
