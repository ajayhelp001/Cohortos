import { Body, Controller, ForbiddenException, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { createHash, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { db } from './access';
import { companyMailTemplates } from './mail-outbox';
import { validate } from './validation';

const eventSchema = z.object({
  event: z.enum(['request', 'delivered', 'soft_bounce', 'hard_bounce', 'invalid_email',
    'blocked', 'spam', 'error', 'deferred']),
  email: z.email().max(254),
  'X-Mailin-custom': z.string().max(100),
  ts_event: z.number().int().min(1577836800),
  source: z.string().optional(),
}).passthrough();

const failedEvents = new Set(['hard_bounce', 'invalid_email', 'blocked', 'spam', 'error']);
const deferredEvents = new Set(['soft_bounce', 'deferred']);
const rank = (event: string | null) => failedEvents.has(event ?? '') ? 3 :
  event === 'delivered' ? 2 : deferredEvents.has(event ?? '') ? 1 : 0;

@Controller('mail/webhook')
export class BrevoWebhookController {
  @Post('brevo')
  async receive(@Req() req: Request, @Body() body: unknown) {
    const token = req.header('x-cohortos-mail-token');
    if (!token || !/^[0-9a-f]{64}$/i.test(token)) throw new ForbiddenException();
    const config = await db.companyMailConfig.findUnique({ where: { id: 'brevo' }, select: { webhookTokenHash: true } });
    if (!config?.webhookTokenHash) throw new ForbiddenException();
    const received = createHash('sha256').update(token).digest();
    if (!timingSafeEqual(received, Buffer.from(config.webhookTokenHash, 'hex'))) throw new ForbiddenException();
    const event = validate(eventSchema, body);
    const id = /^cohortos_id=([a-z0-9_-]{16,64})$/i.exec(event['X-Mailin-custom'])?.[1];
    if (!id || (event.source && event.source.toUpperCase() !== 'SMTP')) return { accepted: true };
    const eventAt = new Date(event.ts_event * 1000);
    if (eventAt.getTime() > Date.now() + 5 * 60000) return { accepted: true };
    await db.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM MailOutbox WHERE id=${id} FOR UPDATE`;
      const row = await tx.mailOutbox.findUnique({ where: { id } });
      if (!row || row.deliveryScope !== 'LIVE' || row.recipient !== event.email.toLowerCase() ||
        ![...companyMailTemplates, 'SMTP_TEST'].includes(row.template)) return;
      if (row.status === 'BOUNCED') return;
      if (rank(event.event) < rank(row.providerStatus)) return;
      if (row.providerEventAt && (row.providerEventAt > eventAt ||
        (row.providerEventAt.getTime() === eventAt.getTime() && rank(row.providerStatus) >= rank(event.event)))) return;
      if (row.status === 'DELIVERED' && deferredEvents.has(event.event)) return;
      const status = failedEvents.has(event.event) ? 'BOUNCED' : deferredEvents.has(event.event) ? 'DEFERRED' :
        event.event === 'delivered' ? 'DELIVERED' : row.status === 'SENDING' || row.status === 'RETRY' ? 'SENT' : row.status;
      await tx.mailOutbox.update({ where: { id }, data: {
        status, providerStatus: event.event, providerEventAt: eventAt,
        ...(status === 'BOUNCED' ? { lastError: 'Brevo reported delivery failure. Review this recipient in Brevo.' } :
          status === 'DEFERRED' ? { lastError: 'Brevo deferred delivery. Check the provider logs.' } :
            status === 'DELIVERED' || status === 'SENT' ? { lastError: null } : {}),
      } });
      await tx.companyAuditEvent.create({ data: { actorId: 'brevo_webhook', action: 'MAIL_PROVIDER_' + event.event.toUpperCase() } });
    });
    return { accepted: true };
  }
}
