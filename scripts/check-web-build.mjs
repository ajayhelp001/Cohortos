// Validate a production build without replacing the active dev server's .next.
import { cpSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { verifyWebSecurity } from '../tests/web-security.mjs';

const source = resolve('apps/web');
const next = createRequire(join(source, 'package.json')).resolve('next/dist/bin/next');
const staging = mkdtempSync(resolve('apps/web/.check-'));
try {
  for (const entry of readdirSync(source)) {
    if (entry.startsWith('.') || entry === 'node_modules' || entry.endsWith('.tsbuildinfo')) continue;
    cpSync(join(source, entry), join(staging, entry), { recursive: true });
  }
  const result = spawnSync(process.execPath, [next, 'build'], {
    cwd: staging, stdio: 'inherit', windowsHide: true,
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
  if (result.status === 0) await verifyWebSecurity(staging);
} finally {
  const target = realpathSync(staging);
  if (dirname(target) === realpathSync(source) && basename(target).startsWith('.check-')) {
    rmSync(target, { recursive: true, maxRetries: 3 });
  }
}
