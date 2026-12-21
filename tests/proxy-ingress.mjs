import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve, join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const web = resolve('apps/web');
const fixture = mkdtempSync(join(web, '.check-proxy-'));
const backend = createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify({ ip: req.headers['x-forwarded-for'], forwarded: req.headers.forwarded }));
});
let child;
let logs = '';
try {
  backend.listen(0, '127.0.0.1');
  await once(backend, 'listening');
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  for (const file of ['server.mjs', 'next.config.mjs', 'package.json']) {
    cpSync(join(web, file), join(fixture, file));
  }
  mkdirSync(join(fixture, 'app'));
  writeFileSync(join(fixture, 'app', 'layout.js'), 'export default function Layout({children}) { return <html><body>{children}</body></html> }');
  writeFileSync(join(fixture, 'app', 'page.js'), 'export default function Page() { return <main>Proxy fixture</main> }');
  child = spawn(process.execPath, ['server.mjs', '--dev'], {
    cwd: fixture,
    env: { ...process.env, WEB_PORT: String(port), WEB_HOST: '127.0.0.1', API_URL: `http://127.0.0.1:${backend.address().port}` },
    stdio: ['ignore', 'ignore', 'pipe'], windowsHide: true,
  });
  child.stderr.on('data', chunk => { logs = (logs + chunk.toString()).slice(-12000); });
  const url = `http://127.0.0.1:${port}/backend/probe`;
  let result;
  for (let i = 0; i < 120 && child.exitCode === null; i++) {
    try { result = await fetch(url); if (result.ok) break; } catch {}
    await wait(250);
  }
  assert(result?.ok, 'Next proxy startup');
  assert.deepEqual(await result.json(), { ip: '127.0.0.1' });
  const spoof = await fetch(url, { headers: { 'X-Forwarded-For': '192.0.2.55', Forwarded: 'for=192.0.2.55' } });
  assert.deepEqual(await spoof.json(), { ip: '127.0.0.1' });
  backend.closeAllConnections();
  await new Promise(resolve => backend.close(resolve));
  const marker = 'PRIVATE_PROXY_QUERY_9876543210';
  const failed = await fetch(url + '?password=' + marker);
  assert(failed.status >= 500);
  assert.match(failed.headers.get('X-Request-ID'), /^[a-f0-9-]{36}$/);
  await failed.text();
  for (let i = 0; i < 40 && !logs.includes('web_request_failed'); i++) await wait(50);
  assert(logs.includes('web_request_failed'));
  assert(!logs.includes(marker));
  console.log('Next ingress forwards socket IP and removes spoofed forwarding headers');
  console.log('Next proxy failure diagnostics exclude query parameters');
} finally {
  if (child && child.exitCode === null) {
    const stopped = once(child, 'exit');
    child.kill();
    await stopped;
  }
  backend.closeAllConnections();
  await new Promise(resolve => backend.close(resolve));
  const target = realpathSync(fixture);
  if (dirname(target) === realpathSync(web) && basename(target).startsWith('.check-proxy-')) {
    rmSync(target, { recursive: true, maxRetries: 6, retryDelay: 250 });
  }
}
