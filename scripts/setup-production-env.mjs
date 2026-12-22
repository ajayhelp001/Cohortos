import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { run } from './backup.mjs';

const target = '.private/production.env';
try {
  mkdirSync('.private', { recursive: true });
  writeFileSync(target, '', { flag: 'wx', mode: 0o600 });
  if (process.platform === 'win32') {
    run('powershell.exe', ['-NoProfile', '-File', resolve('scripts/protect-local-secrets.ps1'), '-Paths', resolve(target)]);
  }
  const values = {
    NODE_ENV: 'production',
    DATABASE_URL: 'REPLACE_WITH_PRIVATE_LIMITED_DATABASE_URL',
    APP_ORIGIN: 'REPLACE_WITH_HTTPS_ORIGIN',
    PORT: '4000',
    JWT_SECRET: randomBytes(32).toString('hex'),
    INTEGRATION_KEY: randomBytes(32).toString('hex'),
    LOCAL_DEMO_OTP: 'false',
    TUITION_SANDBOX: 'false',
    PLATFORM_2FACTOR_KEY: '',
  };
  writeFileSync(target, Object.entries(values).map(([key, value]) => `${key}=${value}`).join('\n') + '\n');
  console.log('Fresh production credentials generated in the protected local file. Configure the private database and HTTPS origin before deployment.');
} catch (error) {
  console.error(error.code === 'EEXIST' ? 'Existing production environment preserved.' : 'Production environment generation failed.');
  process.exitCode = 1;
}
