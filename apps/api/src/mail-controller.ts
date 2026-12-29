import { BadRequestException, Body, ConflictException, Controller, ForbiddenException, Get, NotFoundException, Param, Post, Put, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import { createHash, randomBytes } from 'node:crypto';
import { auth, db } from './access';
import { companyMailTemplates, encryptMailSecret, enqueueMail, mailReady, sendExplicitTest } from './mail-outbox';
import { validate } from './validation';

async function owner(req: Request) {
  const actor = await auth(req);
  if (actor.role !== 'PLATFORM') throw new ForbiddenException();
  return actor;
}

@Controller('mail')
export class MailController {
  @Get('settings')
  async settings(@Req() req: Request) {
    await owner(req);
    const config = await db.companyMailConfig.findUnique({ where: { id: 'brevo' }, select: {
      smtpLogin: true, senderEmail: true, senderName: true, enabled: true, testMailId: true, webhookTokenHash: true, updatedAt: true,
    } });
    const test = config?.testMailId ? await db.mailOutbox.findUnique({
      where: { id: config.testMailId }, select: { status: true, recipient: true, sentAt: true, deliveryScope: true },
    }) : null;
    return { configured: !!config, smtpKeySaved: !!config, deliveryEnabled: await mailReady(db), localDevelopment: process.env.NODE_ENV !== 'production',
      smtpLogin: config?.smtpLogin ?? '', senderEmail: config?.senderEmail ?? '', senderName: config?.senderName ?? '',
      enabled: !!config?.enabled, webhookConfigured: !!config?.webhookTokenHash, updatedAt: config?.updatedAt ?? null, test };
  }

  @Post('settings/webhook-token')
  async rotateWebhookToken(@Req() req: Request) {
    const actor = await owner(req);
    const token = randomBytes(32).toString('hex');
    const webhookTokenHash = createHash('sha256').update(token).digest('hex');
    await db.$transaction(async tx => {
      const changed = await tx.companyMailConfig.updateMany({ where: { id: 'brevo' }, data: { webhookTokenHash } });
      if (!changed.count) throw new ConflictException('Save Company Brevo settings first.');
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'MAIL_WEBHOOK_TOKEN_ROTATED' } });
    });
    return { token, header: 'X-CohortOS-Mail-Token', path: '/backend/mail/webhook/brevo' };
  }

  @Put('settings')
  async saveSettings(@Req() req: Request, @Body() body: unknown) {
    const actor = await owner(req);
    const email = z.email().max(254).transform(value => value.toLowerCase());
    const input = validate(z.strictObject({
      smtpLogin: z.string().trim().min(3).max(254),
      smtpKey: z.string().min(1).max(512).optional(),
      senderEmail: email,
      senderName: z.string().trim().min(1).max(120),
    }), body);
    await db.$transaction(async tx => {
      const existing = await tx.companyMailConfig.findUnique({ where: { id: 'brevo' } });
      if (!existing && !input.smtpKey) throw new BadRequestException('Enter the Brevo SMTP key.');
      const encryptedKey = input.smtpKey ? encryptMailSecret(input.smtpKey) : existing!.encryptedKey;
      const data = { smtpLogin: input.smtpLogin, encryptedKey, senderEmail: input.senderEmail,
        senderName: input.senderName, enabled: false, testMailId: null };
      await tx.companyMailConfig.upsert({ where: { id: 'brevo' }, create: { id: 'brevo', ...data }, update: data });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'MAIL_SETTINGS_SAVED',
        oldValue: existing ? JSON.stringify({ smtpLogin: existing.smtpLogin, senderEmail: existing.senderEmail,
          senderName: existing.senderName, enabled: existing.enabled }) : null,
        newValue: JSON.stringify({ smtpLogin: input.smtpLogin, senderEmail: input.senderEmail,
          senderName: input.senderName, enabled: false, credentialChanged: !!input.smtpKey }) } });
    });
    return { saved: true, enabled: false, message: 'Saved. Send a test email before enabling delivery.' };
  }

  @Post('settings/test')
  async testSettings(@Req() req: Request, @Body() body: unknown) {
    const actor = await owner(req);
    const { recipient, liveTest = false } = validate(z.strictObject({ recipient: z.email().max(254), liveTest: z.boolean().optional() }), body);
    if (liveTest && process.env.NODE_ENV === 'test')
      throw new ConflictException('External SMTP is disabled in automated tests.');
    const result = await db.$transaction(async tx => {
      const config = await tx.companyMailConfig.findUnique({ where: { id: 'brevo' } });
      if (!config) throw new ConflictException('Save your Brevo SMTP settings first.');
      const cutoff = new Date(Date.now() - 60 * 60 * 1000);
      if (await tx.mailOutbox.count({ where: { template: 'SMTP_TEST', createdAt: { gte: cutoff } } }) >= 5)
        throw new ConflictException('Five test emails were already queued this hour. Try again later.');
      if (config.testMailId) {
        const last = await tx.mailOutbox.findUnique({ where: { id: config.testMailId }, select: { createdAt: true } });
        if (last && last.createdAt.getTime() > Date.now() - 60 * 1000)
          throw new ConflictException('Wait one minute before sending another test email.');
      }
      const mail = await enqueueMail(tx, { recipient, template: 'SMTP_TEST',
        text: 'This is a CohortOS company email delivery test. No account action is required.' });
      if (liveTest) await tx.mailOutbox.update({ where: { id: mail.id }, data: { deliveryScope: 'LIVE' } });
      const changed = await tx.companyMailConfig.updateMany({ where: { id: 'brevo', testMailId: config.testMailId }, data: { testMailId: mail.id } });
      if (!changed.count) throw new ConflictException('Another test was queued. Refresh and try again.');
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'MAIL_TEST_QUEUED' } });
      return { id: mail.id, queued: true, localPreview: !liveTest && mail.deliveryScope === 'LOCAL_PREVIEW' };
    });
    if (!liveTest) return result;
    const status = await sendExplicitTest(db, result.id);
    const outcome = await db.mailOutbox.findUnique({ where: { id: result.id }, select: { lastError: true } });
    return { queued: true, localPreview: false, status, message: outcome?.lastError ?? null };
  }

  @Post('settings/enable')
  async enable(@Req() req: Request) {
    const actor = await owner(req);
    if (process.env.NODE_ENV !== 'production') throw new ConflictException('Live email can only be enabled in production after a successful test.');
    await db.$transaction(async tx => {
      const config = await tx.companyMailConfig.findUnique({ where: { id: 'brevo' } });
      if (!config?.testMailId) throw new ConflictException('Send a test email first.');
      const test = await tx.mailOutbox.findUnique({ where: { id: config.testMailId }, select: { status: true, deliveryScope: true } });
      if (!['SENT', 'DELIVERED'].includes(test?.status ?? '') || test?.deliveryScope !== 'LIVE') throw new ConflictException('Wait until the live test email is accepted by SMTP.');
      await tx.companyMailConfig.update({ where: { id: 'brevo' }, data: { enabled: true } });
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'MAIL_DELIVERY_ENABLED' } });
    });
    return { enabled: true };
  }

  @Post('settings/disable')
  async disable(@Req() req: Request) {
    const actor = await owner(req);
    await db.$transaction(async tx => {
      const result = await tx.companyMailConfig.updateMany({ where: { id: 'brevo', enabled: true }, data: { enabled: false } });
      if (!result.count && !(await tx.companyMailConfig.findUnique({ where: { id: 'brevo' } })))
        throw new ConflictException('Save your Brevo SMTP settings first.');
      await tx.companyAuditEvent.create({ data: { actorId: actor.userId, action: 'MAIL_DELIVERY_DISABLED' } });
    });
    return { enabled: false };
  }

  @Get('outbox')
  async outbox(@Req() req: Request, @Query() query: unknown) {
    await owner(req);
    const { status } = validate(z.strictObject({
      status: z.enum(['PENDING', 'SENDING', 'RETRY', 'FAILED', 'UNKNOWN', 'SENT', 'DELIVERED', 'DEFERRED', 'BOUNCED']).optional(),
    }), query);
    const rows = await db.mailOutbox.findMany({
      where: { template: { in: [...companyMailTemplates, 'SMTP_TEST'] }, ...(status ? { status } : {}) },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 51,
      select: {
        id: true, tenantId: true, recipient: true, template: true, deliveryScope: true, status: true,
        attempts: true, lastError: true, createdAt: true, sentAt: true, providerStatus: true, providerEventAt: true,
        tenant: { select: { name: true } },
      },
    });
    return { deliveryEnabled: await mailReady(db), rows: rows.slice(0, 50), hasMore: rows.length > 50 };
  }

  @Post('outbox/:id/retry')
  async retry(@Req() req: Request, @Param('id') id: string) {
    const actor = await owner(req);
    const mailId = validate(z.string().min(1).max(191), id);
    return db.$transaction(async tx => {
      const row = await tx.mailOutbox.findUnique({ where: { id: mailId }, select: { tenantId: true, template: true, status: true, deliveryScope: true } });
      if (!row || !row.tenantId || !companyMailTemplates.includes(row.template as typeof companyMailTemplates[number]) ||
        row.status !== 'FAILED' || row.deliveryScope !== 'LIVE') throw new NotFoundException('Failed live mail not found.');
      const updated = await tx.mailOutbox.updateMany({
        where: { id: mailId, template: { in: companyMailTemplates }, status: 'FAILED', deliveryScope: 'LIVE', tenantId: row.tenantId },
        data: { status: 'PENDING', attempts: 0, lastError: null, nextAttemptAt: new Date() },
      });
      if (!updated.count) throw new NotFoundException('Failed mail not found.');
      await tx.auditEvent.create({ data: {
        tenantId: row.tenantId!, actorId: actor.userId, action: 'MAIL_RETRY_REQUESTED',
      } });
      return { queued: true, deliveryEnabled: await mailReady(db) };
    });
  }
}
