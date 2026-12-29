import { Prisma, PrismaClient } from '@prisma/client';
import nodemailer from 'nodemailer';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

type MailTemplate = 'ACADEMY_REGISTERED' | 'KYC_APPROVED' | 'KYC_REJECTED' | 'KYC_RESUBMISSION_REQUIRED' |
  'PARTNER_REGISTERED' | 'PARTNER_PASSWORD_RESET' | 'SETUP_LINK_RESEND' | 'AUTHENTICATOR_RESET' |
  'INVOICE' | 'CREDIT_RECEIPT' | 'PAYOUT_PAID' | 'SMTP_TEST' | 'ACADEMY_SMTP_TEST';

const subjects: Record<MailTemplate, string> = {
  ACADEMY_REGISTERED: 'Set up your CohortOS academy account',
  KYC_APPROVED: 'Your CohortOS documents were approved',
  KYC_REJECTED: 'Action needed on your CohortOS documents',
  KYC_RESUBMISSION_REQUIRED: 'Upload fresh owner documents for your academy',
  PARTNER_REGISTERED: 'Your CohortOS partner registration',
  PARTNER_PASSWORD_RESET: 'Reset your CohortOS partner password',
  SETUP_LINK_RESEND: 'Your CohortOS account setup link',
  AUTHENTICATOR_RESET: 'Your CohortOS authenticator was reset',
  INVOICE: 'Your CohortOS invoice',
  CREDIT_RECEIPT: 'Your CohortOS credit receipt',
  PAYOUT_PAID: 'Your CohortOS payout',
  SMTP_TEST: 'CohortOS email delivery test',
  ACADEMY_SMTP_TEST: 'CohortOS academy email test',
};
// Tenant-linked onboarding notices are still sent by the company. Academy mail
// needs its own explicit template and sender scope before entering this queue.
export const companyMailTemplates: MailTemplate[] = ['ACADEMY_REGISTERED', 'KYC_APPROVED', 'KYC_REJECTED',
  'KYC_RESUBMISSION_REQUIRED',
  'PARTNER_REGISTERED', 'PARTNER_PASSWORD_RESET', 'SETUP_LINK_RESEND', 'AUTHENTICATOR_RESET', 'INVOICE',
  'CREDIT_RECEIPT', 'PAYOUT_PAID'];
const mailKey = () => Buffer.from(process.env.INTEGRATION_KEY || '', 'hex');
function seal(text: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', mailKey(), iv);
  const bytes = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64');
}
function open(value: string) {
  const bytes = Buffer.from(value, 'base64');
  const cipher = createDecipheriv('aes-256-gcm', mailKey(), bytes.subarray(0, 12));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
}
export const encryptMailSecret = seal;
export const decryptMailSecret = open;

// Keep message content encrypted at rest. Callers must use vetted template IDs;
// sensitive setup links also need one-time, expiring tokens at their source.
export async function enqueueMail(
  tx: Prisma.TransactionClient,
  data: { tenantId?: string; recipient: string; template: MailTemplate; text: string },
) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.recipient) || data.recipient.length > 254)
    throw new Error('Invalid mail recipient');
  if (data.text.length > 4000) throw new Error('Mail content is too long');
  return tx.mailOutbox.create({ data: {
    tenantId: data.tenantId, recipient: data.recipient.toLowerCase(), template: data.template,
    deliveryScope: process.env.NODE_ENV === 'production' ? 'LIVE' : 'LOCAL_PREVIEW',
    payload: seal(data.text),
  } });
}

export async function mailReady(db: PrismaClient) {
  if (process.env.NODE_ENV !== 'production') return false;
  return !!(await db.companyMailConfig.findUnique({ where: { id: 'brevo' }, select: { enabled: true } }))?.enabled;
}

export function deliveryFailure(error: unknown): 'RETRY' | 'FAILED' | 'UNKNOWN' {
  const responseCode = typeof error === 'object' && error !== null &&
    'responseCode' in error ? (error as { responseCode?: unknown }).responseCode : undefined;
  if (typeof responseCode === 'number' && responseCode >= 400 && responseCode < 500) return 'RETRY';
  if (typeof responseCode === 'number' && responseCode >= 500 && responseCode < 600) return 'FAILED';
  // An interrupted connection may have delivered the message already.
  return 'UNKNOWN';
}
export function safeMailFailure(error: unknown) {
  const responseCode = typeof error === 'object' && error !== null && 'responseCode' in error
    ? (error as { responseCode?: unknown }).responseCode : undefined;
  const command = typeof error === 'object' && error !== null && 'command' in error
    ? (error as { command?: unknown }).command : undefined;
  if (responseCode === 525) return 'Brevo blocked this computer\'s outbound IP. Authorize it in Brevo Settings > Security > Authorized IPs.';
  if (responseCode === 535) return 'Brevo rejected the SMTP login or key. Check the SMTP tab credentials, then save and test again.';
  if (responseCode === 550 || responseCode === 553) return 'Brevo rejected the sender address. Verify the sender or domain in Brevo.';
  const code = typeof responseCode === 'number' && responseCode >= 400 && responseCode <= 599
    ? String(responseCode) : '';
  const stage = typeof command === 'string' && /^(AUTH|MAIL FROM|RCPT TO|DATA)$/i.test(command)
    ? command.toUpperCase() : '';
  return code ? `Brevo SMTP ${code}${stage ? ` at ${stage}` : ''}. Check Brevo Transactional logs for this recipient.`
    : 'Brevo rejected the test. Check Brevo Transactional logs for this recipient.';
}

// A deliberate owner action can test SMTP from local development. Routine
// development outbox records remain LOCAL_PREVIEW and never reach this path.
export async function sendExplicitTest(db: PrismaClient, id: string) {
  if (process.env.NODE_ENV === 'test') throw new Error('External SMTP is disabled in automated tests.');
  const config = await db.companyMailConfig.findUnique({ where: { id: 'brevo' } });
  const row = await db.mailOutbox.findUnique({ where: { id } });
  if (!config || !row || row.template !== 'SMTP_TEST' || row.deliveryScope !== 'LIVE' || row.status !== 'PENDING')
    return 'FAILED';
  const claimed = await db.mailOutbox.updateMany({
    where: { id, template: 'SMTP_TEST', deliveryScope: 'LIVE', status: 'PENDING' },
    data: { status: 'SENDING', attempts: { increment: 1 }, nextAttemptAt: new Date(Date.now() + 5 * 60000) },
  });
  if (!claimed.count) return 'UNKNOWN';
  let transport: ReturnType<typeof nodemailer.createTransport> | undefined;
  let accepted = false;
  try {
    transport = nodemailer.createTransport({
      host: 'smtp-relay.brevo.com', port: 587, secure: false, requireTLS: true,
      tls: { minVersion: 'TLSv1.2', servername: 'smtp-relay.brevo.com' },
      auth: { user: config.smtpLogin, pass: decryptMailSecret(config.encryptedKey) },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    });
    await transport.sendMail({
      from: { name: config.senderName, address: config.senderEmail }, to: row.recipient,
      subject: subjects.SMTP_TEST, text: open(row.payload),
      messageId: `<${createHash('sha256').update(row.id).digest('hex')}@${config.senderEmail.split('@')[1]}>`,
      headers: { 'X-Mailin-custom': `cohortos_id=${row.id}` },
    });
    accepted = true;
    await db.mailOutbox.updateMany({ where: { id, status: 'SENDING' }, data: { status: 'SENT', sentAt: new Date(), lastError: null } });
    return 'SENT';
  } catch (error) {
    if (accepted) {
      await db.mailOutbox.updateMany({ where: { id, status: 'SENDING', deliveryScope: 'LIVE' },
        data: { status: 'UNKNOWN', lastError: 'SMTP accepted this test, but its final status needs provider review.' } });
      return 'UNKNOWN';
    }
    const status = deliveryFailure(error);
    await db.mailOutbox.updateMany({ where: { id, status: 'SENDING', deliveryScope: 'LIVE' }, data: {
      status: status === 'UNKNOWN' ? 'UNKNOWN' : status === 'RETRY' ? 'RETRY' : 'FAILED',
      lastError: status === 'UNKNOWN' ? 'Delivery outcome uncertain; check Brevo logs.' :
        safeMailFailure(error),
      nextAttemptAt: new Date(Date.now() + 2 * 60000),
    } });
    return status;
  } finally {
    transport?.close();
  }
}

// Academy tests have their own template and are never selected by the Company
// worker. Each send is an explicit administrator action against one tenant.
export async function sendExplicitAcademyTest(db: PrismaClient, id: string, tenantId: string) {
  if (process.env.NODE_ENV === 'test') throw new Error('External SMTP is disabled in automated tests.');
  const row = await db.mailOutbox.findFirst({ where: {
    id, tenantId, template: 'ACADEMY_SMTP_TEST', deliveryScope: 'LIVE', status: 'PENDING',
  } });
  const integration = await db.integration.findUnique({ where: { tenantId_provider: { tenantId, provider: 'Brevo SMTP' } } });
  if (!row || !integration) return 'FAILED';
  const config = JSON.parse(open(integration.encryptedConfig)) as {
    smtpLogin: string; smtpKey: string; senderEmail: string; senderName: string;
  };
  const claimed = await db.mailOutbox.updateMany({ where: {
    id, tenantId, template: 'ACADEMY_SMTP_TEST', deliveryScope: 'LIVE', status: 'PENDING', attempts: 0,
  }, data: { status: 'SENDING', attempts: 1, nextAttemptAt: new Date(Date.now() + 5 * 60000) } });
  if (!claimed.count) return 'UNKNOWN';
  const transport = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com', port: 587, secure: false, requireTLS: true,
    tls: { minVersion: 'TLSv1.2', servername: 'smtp-relay.brevo.com' },
    auth: { user: config.smtpLogin, pass: config.smtpKey },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  let accepted = false;
  try {
    await transport.sendMail({
      from: { name: config.senderName, address: config.senderEmail }, to: row.recipient,
      subject: subjects.ACADEMY_SMTP_TEST, text: open(row.payload),
      messageId: `<${createHash('sha256').update(row.id).digest('hex')}@${config.senderEmail.split('@')[1]}>`,
    });
    accepted = true;
    await db.mailOutbox.update({ where: { id }, data: { status: 'SENT', sentAt: new Date(), lastError: null } });
    return 'SENT';
  } catch (error) {
    const status = accepted ? 'UNKNOWN' : deliveryFailure(error);
    await db.mailOutbox.updateMany({ where: { id, tenantId, status: 'SENDING', deliveryScope: 'LIVE' }, data: {
      status: status === 'RETRY' ? 'FAILED' : status,
      lastError: accepted ? 'SMTP accepted this test, but its final status needs provider review.' :
        status === 'UNKNOWN' ? 'Delivery outcome uncertain; check Brevo logs.' : safeMailFailure(error),
    } });
    return status;
  } finally { transport.close(); }
}

export async function drainMailOutbox(db: PrismaClient) {
  if (process.env.NODE_ENV !== 'production') return 0;
  const config = await db.companyMailConfig.findUnique({ where: { id: 'brevo' } });
  // Explicit SMTP test sends run through sendExplicitTest. The background
  // worker must never deliver any queued row while company mail is paused.
  if (!config?.enabled) return 0;
  await db.mailOutbox.updateMany({
    where: { deliveryScope: 'LIVE', template: { in: companyMailTemplates }, status: 'SENDING', nextAttemptAt: { lte: new Date() } },
    data: { status: 'UNKNOWN', lastError: 'Delivery may have been accepted; review before any manual resend.' },
  });
  const rows = await db.mailOutbox.findMany({
    where: { deliveryScope: 'LIVE', template: { in: companyMailTemplates }, status: { in: ['PENDING', 'RETRY'] },
      nextAttemptAt: { lte: new Date() }, attempts: { lt: 5 } },
    orderBy: { createdAt: 'asc' }, take: 10,
  });
  if (!rows.length) return 0;
  const transporter = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com', port: 587, secure: false,
    requireTLS: true, tls: { minVersion: 'TLSv1.2', servername: 'smtp-relay.brevo.com' },
    auth: { user: config.smtpLogin, pass: decryptMailSecret(config.encryptedKey) },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  let sent = 0;
  try {
    for (const row of rows) {
      const claimed = await db.mailOutbox.updateMany({
        where: { id: row.id, deliveryScope: 'LIVE', template: { in: companyMailTemplates }, status: row.status, attempts: row.attempts },
        data: { status: 'SENDING', attempts: { increment: 1 }, nextAttemptAt: new Date(Date.now() + 5 * 60000) },
      });
      if (!claimed.count) continue;
      let accepted = false;
      try {
        const subject = subjects[row.template as MailTemplate];
        if (!subject) throw new Error('Unsupported template');
        const body = open(row.payload);
        if (body.length > 4000) throw new Error('Invalid template payload');
        await transporter.sendMail({
          from: { name: config.senderName, address: config.senderEmail },
          to: row.recipient, subject, text: body,
          messageId: `<${createHash('sha256').update(row.id).digest('hex')}@${config.senderEmail.split('@')[1]}>`,
          headers: { 'X-Mailin-custom': `cohortos_id=${row.id}` },
        });
        accepted = true;
        await db.mailOutbox.updateMany({ where: { id: row.id, status: 'SENDING' }, data: { status: 'SENT', sentAt: new Date(), lastError: null } });
        sent++;
      } catch (error) {
        if (accepted) {
          // Preserve the claim; the next run marks it UNKNOWN rather than resending.
          continue;
        }
        const attempts = row.attempts + 1;
        const outcome = deliveryFailure(error);
        await db.mailOutbox.updateMany({
          where: { id: row.id, status: 'SENDING', deliveryScope: 'LIVE' },
          data: {
            status: outcome === 'RETRY' && attempts < 5 ? 'RETRY' : outcome === 'RETRY' ? 'FAILED' : outcome,
            lastError: outcome === 'UNKNOWN' ? 'Delivery outcome uncertain; review before any manual resend.' : safeMailFailure(error),
            nextAttemptAt: new Date(Date.now() + Math.min(60, 2 ** attempts) * 60000),
          },
        });
      }
    }
  } finally {
    transporter.close();
  }
  return sent;
}
