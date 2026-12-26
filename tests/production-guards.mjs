import assert from 'node:assert/strict';
import { createCipheriv, createHash, randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { PrismaClient } from '@prisma/client';

const productionOrigin = 'https://cohortos.example.test';

function productionEnv(env) {
  return { ...env, NODE_ENV: 'production', APP_ORIGIN: productionOrigin, LOCAL_DEMO_OTP: 'false', TUITION_SANDBOX: 'false' };
}

async function expectRefusal(args, cwd, env, expected) {
  const child = spawn(process.execPath, args, { cwd, env, windowsHide: true, stdio: ['ignore', 'ignore', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-12000); });
  const timeout = setTimeout(() => child.kill(), 20000);
  try {
    const [code] = await once(child, 'close');
    if (code !== 1 || !stderr.includes(expected)) {
      console.error('Production guard probe failed:', expected, 'exit:', code);
    }
    assert.equal(code, 1, 'Guard must exit with status 1');
    assert(stderr.includes(expected), 'Expected safe production refusal: ' + expected);
  } finally {
    clearTimeout(timeout);
  }
}

export function verifySeededProductionRefusal(output, cwd, env) {
  return expectRefusal([resolve(output, 'main.js')], cwd, productionEnv(env), 'demo or apex academy exists');
}

export async function verifyProductionGuards(database, port, output, cwd, env, excessiveDatabase) {
  const target = new URL(database);
  assert(target.hostname === '127.0.0.1' && target.port !== '3306' && target.pathname === '/fresh');
  const db = new PrismaClient({ datasourceUrl: database });
  const prod = productionEnv(env);
  const main = resolve(output, 'main.js');
  try {
    assert.equal(await db.tenant.count(), 0);
    await expectRefusal([main], cwd, { ...prod, DATABASE_URL: database }, 'dedicated password-protected runtime database account');
    await expectRefusal([main], cwd, { ...prod, DATABASE_URL: excessiveDatabase }, 'runtime account has excessive database privileges');
    const runtime = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
    try {
      await assert.rejects(runtime.$executeRaw`CREATE TABLE denied_runtime_ddl (id INT)`);
      await assert.rejects(runtime.$queryRaw`SELECT User FROM mysql.user`);
      assert.equal(await runtime.tenant.count(), 0);
    } finally { await runtime.$disconnect(); }
    await expectRefusal([main], cwd, { ...prod, LOCAL_DEMO_OTP: 'true' }, 'disable LOCAL_DEMO_OTP');
    await expectRefusal([main], cwd, { ...prod, TUITION_SANDBOX: 'true' }, 'disable TUITION_SANDBOX');
    await expectRefusal(['prisma/seed.cjs'], cwd, prod, 'Demo seeding is disabled in production');
    await expectRefusal(['prisma/seed.cjs'], cwd, { ...env, NODE_ENV: 'test', APP_ORIGIN: productionOrigin }, 'local HTTP application origin');
    await expectRefusal(['prisma/seed.cjs'], cwd, { ...env, NODE_ENV: 'staging' }, 'explicit local development or test mode');
    await expectRefusal(['prisma/seed.cjs'], cwd, { ...env, DATABASE_URL: 'mysql://127.0.0.2:3306/fresh' }, 'loopback MySQL database');
    assert.equal(await db.user.count(), 0, 'Refused seed performed no writes');

    for (const slug of ['demo', 'apex']) {
      const tenant = await db.tenant.create({ data: { slug, name: 'Guard fixture', displayName: 'Guard fixture', active: false } });
      await expectRefusal([main], cwd, prod, 'demo or apex academy exists');
      await db.tenant.delete({ where: { id: tenant.id } });
    }
    const seededOwner = await db.user.create({ data: { email: 'owner@cohortos.test', name: 'Guard fixture', passwordHash: 'unused', platformOwner: true } });
    await expectRefusal([main], cwd, prod, 'seeded platform owner exists');
    await db.user.delete({ where: { id: seededOwner.id } });

    const tenant = await db.tenant.create({ data: { slug: 'guard-fixture', name: 'Guard fixture', displayName: 'Guard fixture' } });
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', Buffer.from(env.INTEGRATION_KEY, 'hex'), iv);
    cipher.setAAD(Buffer.from('SMS OTP:' + tenant.id));
    const encrypted = Buffer.concat([cipher.update(JSON.stringify({ mode: 'development' })), cipher.final()]);
    const config = await db.integration.create({ data: {
      tenantId: tenant.id, provider: 'SMS OTP', label: 'off',
      encryptedConfig: Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64'),
    } });
    await expectRefusal([main], cwd, prod, 'stored development SMS OTP configuration exists');
    await db.integration.delete({ where: { id: config.id } });
    await db.tenant.delete({ where: { id: tenant.id } });

    // Verify the clean production path and reserve demo slugs even after startup.
    const owner = await db.user.create({ data: { email: 'guard-owner@example.test', name: 'Guard fixture', passwordHash: 'unused', platformOwner: true } });
    const token = randomBytes(32).toString('hex');
    await db.loginSession.create({ data: { id: 'otp-guard-fixture', userId: owner.id, role: 'PLATFORM', device: 'Fixture', expires: new Date(Date.now() + 120000), digest: createHash('sha256').update(token).digest('hex') } });
    const server = spawn(process.execPath, [main], { cwd, env: prod, windowsHide: true, stdio: 'ignore' });
    try {
      const url = 'http://127.0.0.1:' + port;
      let ready = false;
      for (let i = 0; i < 120 && server.exitCode === null; i++) {
        try { ready = (await fetch(url + '/health')).ok; } catch {}
        if (ready) break;
        await wait(250);
      }
      assert(ready, 'Clean production API startup');
      assert.equal((await fetch(url + '/session', { headers: { Cookie: '__Host-cohortos_company=' + token } })).status, 200);
      for (const slug of ['demo', 'apex']) {
        const response = await fetch(url + '/academies', {
          method: 'POST', headers: { Origin: productionOrigin, Cookie: '__Host-cohortos_company=' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({ slug, name: 'Guard fixture', adminName: 'Admin', adminEmail: 'fixture@example.test', adminPassword: randomBytes(24).toString('hex') }),
        });
        assert.equal(response.status, 400, 'Reserved academy code');
      }
      assert.equal(await db.tenant.count(), 0);
    } finally {
      if (server.exitCode === null) {
        const stopped = once(server, 'exit');
        server.kill();
        await stopped;
      }
    }
    await db.user.delete({ where: { id: owner.id } });
    assert.equal(await db.user.count(), 0);
    console.log('Production mock flags, inactive demo academies, seeded owner, stored OTP mode, seed protection and clean startup verified');
  } finally {
    await db.$disconnect();
  }
}
