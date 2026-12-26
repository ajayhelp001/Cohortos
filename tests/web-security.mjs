import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';

// Run against an isolated, freshly built production web server.
export async function verifyWebSecurity(directory) {
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const server = spawn(process.execPath, ['server.mjs'], {
    cwd: directory, windowsHide: true, stdio: 'ignore',
    env: { ...process.env, NODE_ENV: 'production', WEB_HOST: '127.0.0.1', WEB_PORT: String(port) },
  });
  const origin = `http://127.0.0.1:${port}`;
  try {
    let response;
    for (let i = 0; i < 120 && server.exitCode === null; i++) {
      try { response = await fetch(origin); if (response.ok) break; } catch {}
      await wait(250);
    }
    assert(response?.ok, 'Production Next startup');

    async function inspect(result, camera) {
      assert(result.ok);
      const csp = result.headers.get('content-security-policy');
      assert(csp);
      const script = csp.split('; ').find(value => value.startsWith('script-src '));
      assert(script);
      assert.match(script, /^script-src 'self' 'nonce-[A-Za-z0-9+/=]+'$/);
      assert(csp.includes("connect-src 'self'"));
      assert(csp.includes("frame-ancestors 'none'"));
      assert(csp.includes("object-src 'none'"));
      assert.match(result.headers.get('strict-transport-security'), /max-age=31536000/);
      assert.equal(result.headers.get('cross-origin-opener-policy'), 'same-origin');
      assert.equal(result.headers.get('x-frame-options'), 'DENY');
      assert.equal(result.headers.get('x-content-type-options'), 'nosniff');
      assert(result.headers.get('permissions-policy').includes(`camera=${camera}`));
      assert(result.headers.get('permissions-policy').includes('microphone=()'));
      assert(result.headers.get('cache-control').includes('no-store'));
      const nonce = script.match(/nonce-([^']+)/)[1];
      const html = await result.text();
      const inline = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)].filter(match => !/\bsrc=/.test(match[1]));
      assert(inline.length, 'Next bootstrap scripts rendered');
      assert(inline.every(match => match[1].includes(`nonce="${nonce}"`)), 'Every inline script must have the response nonce');
      return nonce;
    }

    const first = await inspect(response, '()');
    assert.equal((await fetch(origin+'/panel')).status,200);
    assert.equal((await fetch(origin+'/referral')).status,200);
    const second = await inspect(await fetch(origin, { headers: { 'Content-Security-Policy': "script-src 'nonce-forged'" } }), '()');
    assert.notEqual(first, second, 'Nonces cannot be reused across documents');
    assert.notEqual(second, 'forged');
    await inspect(await fetch(origin + '/exam/attempt/test-fixture'), '(self)');
    const missing = await fetch(origin + '/exam/attempt/test-fixture/extra');
    assert.equal(missing.status, 404);
    assert(missing.headers.get('permissions-policy').includes('camera=()'));
    console.log('Production headers, scoped camera policy, nonce uniqueness and inline script coverage verified');
  } finally {
    if (server.exitCode === null) {
      const stopped = once(server, 'exit');
      server.kill();
      await stopped;
    }
  }
}
