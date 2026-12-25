import { Prisma, PrismaClient } from '@prisma/client';
import nodemailer from 'nodemailer';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

type MailTemplate = 'ACADEMY_REGISTERED' | 'KYC_APPROVED' | 'KYC_REJECTED' |
  'PARTNER_REGISTERED' | 'SETUP_LINK_RESEND' | 'AUTHENTICATOR_RESET' |
  'INVOICE' | 'CREDIT_RECEIPT' | 'PAYOUT_PAID';

const subjects: Record<MailTemplate, string> = {
  ACADEMY_REGISTERED: 'Your CohortOS academy registration',
  KYC_APPROVED: 'Your CohortOS documents were approved',
  KYC_REJECTED: 'Action needed on your CohortOS documents',
  PARTNER_REGISTERED: 'Your CohortOS partner registration',
  SETUP_LINK_RESEND: 'Your CohortOS account setup link',
  AUTHENTICATOR_RESET: 'Your CohortOS authenticator was reset',
  INVOICE: 'Your CohortOS invoice',
  CREDIT_RECEIPT: 'Your CohortOS credit receipt',
  PAYOUT_PAID: 'Your CohortOS payout',
};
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
    payload: seal(data.text),
  } });
}

export function mailReady() {
  return process.env.BREVO_MAIL_ENABLED === 'true' && process.env.NODE_ENV === 'production' &&
    !!(process.env.BREVO_SMTP_LOGIN && process.env.BREVO_SMTP_KEY &&
    process.env.BREVO_FROM_EMAIL && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(process.env.BREVO_FROM_EMAIL));
}

export async function drainMailOutbox(db: PrismaClient) {
  if (!mailReady()) return 0;
  await db.mailOutbox.updateMany({
    where: { status: 'SENDING', attempts: { gte: 5 }, nextAttemptAt: { lte: new Date() } },
    data: { status: 'FAILED', lastError: 'Delivery interrupted; review before retrying.' },
  });
  const rows = await db.mailOutbox.findMany({
    where: { status: { in: ['PENDING', 'RETRY', 'SENDING'] }, nextAttemptAt: { lte: new Date() }, attempts: { lt: 5 } },
    orderBy: { createdAt: 'asc' }, take: 10,
  });
  if (!rows.length) return 0;
  const transporter = nodemailer.createTransport({
    host: 'smtp-relay.brevo.com', port: 587, secure: false,
    requireTLS: true, tls: { minVersion: 'TLSv1.2', servername: 'smtp-relay.brevo.com' },
    auth: { user: process.env.BREVO_SMTP_LOGIN!, pass: process.env.BREVO_SMTP_KEY! },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  let sent = 0;
  for (const row of rows) {
    const claimed = await db.mailOutbox.updateMany({
      where: { id: row.id, status: row.status, attempts: row.attempts },
      data: { status: 'SENDING', attempts: { increment: 1 }, nextAttemptAt: new Date(Date.now() + 5 * 60000) },
    });
    if (!claimed.count) continue;
    try {
      const subject = subjects[row.template as MailTemplate];
      if (!subject) throw new Error('Unsupported template');
      const body = open(row.payload);
      if (body.length > 4000) throw new Error('Invalid template payload');
      await transporter.sendMail({
        from: { name: 'CohortOS', address: process.env.BREVO_FROM_EMAIL! },
        to: row.recipient, subject, text: body,
        messageId: `<${createHash('sha256').update(row.id).digest('hex')}@${process.env.BREVO_FROM_EMAIL!.split('@')[1]}>`,
      });
      await db.mailOutbox.update({ where: { id: row.id }, data: { status: 'SENT', sentAt: new Date(), lastError: null } });
      sent++;
    } catch {
      const attempts = row.attempts + 1;
      await db.mailOutbox.update({ where: { id: row.id }, data: {
        status: attempts >= 5 ? 'FAILED' : 'RETRY', lastError: 'Delivery failed; review provider settings and logs.',
        nextAttemptAt: new Date(Date.now() + Math.min(60, 2 ** attempts) * 60000),
      } });
    }
  }
  transporter.close();
  return sent;
}
