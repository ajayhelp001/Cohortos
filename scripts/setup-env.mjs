import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { run } from './backup.mjs';
const target = new URL('../apps/api/.env', import.meta.url);
const template = readFileSync(new URL('../apps/api/.env.example', import.meta.url), 'utf8');
const output = template.replace(/^JWT_SECRET=REPLACE_ME$/m, 'JWT_SECRET='+randomBytes(32).toString('hex'))
  .replace(/^INTEGRATION_KEY=REPLACE_ME$/m, 'INTEGRATION_KEY='+randomBytes(32).toString('hex'))
  .replace(/^DEMO_PASSWORD=REPLACE_ME$/m, 'DEMO_PASSWORD='+randomBytes(18).toString('base64url'));
try {
  writeFileSync(target, '', { flag: 'wx', mode: 0o600 });
  if (process.platform === 'win32') {
    run('powershell.exe', ['-NoProfile', '-File', fileURLToPath(new URL('protect-local-secrets.ps1', import.meta.url)), '-Paths', fileURLToPath(target)]);
  }
  writeFileSync(target, output);
  console.log('Local development environment created. Read DEMO_PASSWORD in apps/api/.env. Do not share or commit this file.');
} catch (e) {
  if (e.code !== 'EEXIST') throw e;
  console.log('Existing environment preserved: '+fileURLToPath(target));
}
