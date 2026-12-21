import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export async function verifySafeErrors({ database, origin, env, diagnostics }) {
  const target = new URL(database);
  assert(target.hostname === '127.0.0.1' && target.port !== '3306' && target.pathname === '/fresh');
  const marker = 'PRIVATE_FIXTURE_OTP_PASSWORD_9876543210';
  const forgedId = '00000000-0000-4000-8000-000000000000';
  const ids = new Set();
  async function check(path, status, body, headers = {}) {
    const response = await fetch(origin + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json', 'X-Request-ID': forgedId, ...headers },
      body,
    });
    assert.equal(response.status, status, 'Safe response status');
    const id = response.headers.get('X-Request-ID');
    assert.match(id, uuid);
    assert.notEqual(id, forgedId);
    assert(!ids.has(id), 'Each request has a unique identifier');
    ids.add(id);
    const result = await response.json();
    if (status >= 400) {
      assert.equal(result.requestId, id);
      assert.equal(result.statusCode, status);
      assert.deepEqual(Object.keys(result).sort(), ['message', 'requestId', 'statusCode']);
      assert(!JSON.stringify(result).includes(marker));
    }
    return result;
  }

  await check('/health', 200);
  await check('/unmatched/' + marker + '?token=' + marker, 404);
  await check('/login', 403, JSON.stringify({ password: marker }), { Origin: 'https://unapproved.example.test' });
  await check('/login', 400, '{"password":"' + marker + '",');
  await check('/login', 413, JSON.stringify({ password: marker.repeat(4000) }));
  await check('/login', 415, JSON.stringify({ password: marker }), { 'Content-Type': 'application/json; charset=iso-8859-1' });
  const unknown = await check('/login', 400, JSON.stringify({ academy: 'demo', identifier: 'admin@demo.test', password: marker, [marker]: true }));
  assert.match(unknown.message, /Unexpected field/);
  await check('/otp', 400, JSON.stringify({ academy: 'demo', identifier: 'admin@demo.test', mobile: '9876543210', kind: marker }));

  // A forced server-side JSON parsing error contains private-looking data in its
  // original exception. This uses an isolated fixture, never a real account.
  const db = new PrismaClient({ datasourceUrl: database });
  const user = await db.user.findUniqueOrThrow({ where: { email: 'admin@demo.test' } });
  try {
    await db.user.update({ where: { id: user.id }, data: { recovery: marker } });
    const challenge = await check('/login', 200, JSON.stringify({ academy: 'demo', identifier: user.email, password: env.DEMO_PASSWORD }));
    const failure = await check('/mfa', 500, JSON.stringify({ ticket: challenge.ticket, code: challenge.mockCode }));
    assert.equal(failure.message, 'The server could not complete your request. Please try again.');
    for (let i = 0; i < 40 && !diagnostics().includes(failure.requestId); i++) await wait(50);
    const logs = diagnostics();
    const event = logs.split(/\r?\n/).find(line => line.includes(failure.requestId));
    assert(event, 'Request ID is present in the diagnostic event');
    const entry = JSON.parse(event);
    assert.deepEqual(entry, { event: 'request_failed', requestId: failure.requestId, method: 'POST', route: '/mfa', status: 500, category: 'syntax_error' });
    for (const secret of [marker, env.DEMO_PASSWORD, challenge.ticket, 'admin@demo.test']) {
      assert(!logs.includes(secret), 'Sensitive fixture absent from runtime diagnostics');
    }
  } finally {
    await db.user.update({ where: { id: user.id }, data: { recovery: user.recovery } });
    await db.authChallenge.deleteMany({ where: { userId: user.id } });
    await db.$disconnect();
  }
  console.log('Safe request IDs, body-parser errors, validation, forced 500 and structured log redaction verified');
}
