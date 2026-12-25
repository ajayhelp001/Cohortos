import assert from 'node:assert/strict';
import { enqueueMail, drainMailOutbox, mailReady } from '../apps/api/src/mail-outbox';

async function main() {
process.env.INTEGRATION_KEY = '1'.repeat(64);
delete process.env.BREVO_SMTP_LOGIN;
delete process.env.BREVO_SMTP_KEY;
delete process.env.BREVO_FROM_EMAIL;
let stored: Record<string, unknown> | undefined;
const tx = { mailOutbox: { create: async ({ data }: { data: Record<string, unknown> }) => {
  stored = data;
  return data;
} } } as never;
await assert.rejects(() => enqueueMail(tx, {
  tenantId: 'academy-1', recipient: ' Admin@Example.com ',
  template: 'ACADEMY_REGISTERED', text: 'Private registration notice',
}));
assert.equal(stored, undefined, 'recipient validation must reject spaces');
await enqueueMail(tx, {
  tenantId: 'academy-1', recipient: 'Admin@Example.com',
  template: 'ACADEMY_REGISTERED', text: 'Private registration notice',
});
assert.equal(stored?.recipient, 'admin@example.com');
assert.notEqual(stored?.payload, 'Private registration notice');
assert.ok(!String(stored?.payload).includes('Private registration notice'));
assert.equal(mailReady(), false);
assert.equal(await drainMailOutbox({} as never), 0, 'no SMTP credentials must not touch the database or send');
console.log('Mail outbox local checks passed');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
