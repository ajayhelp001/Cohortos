import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { backup, bin, run } from './backup.mjs';
import { apiEnvFile, localDatabaseUrl, roleConfiguration, rolesFile, runtimeConfiguration } from './database-roles.mjs';

const names = { DATABASE_APP_URL: 'cohortos_app', DATABASE_MIGRATION_URL: 'cohortos_migration', DATABASE_BACKUP_URL: 'cohortos_backup' };
const grants = {
  DATABASE_APP_URL: 'SELECT, INSERT, UPDATE, DELETE',
  DATABASE_MIGRATION_URL: 'SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES, SHOW VIEW, CREATE ROUTINE, ALTER ROUTINE, EXECUTE, TRIGGER',
  DATABASE_BACKUP_URL: 'SELECT, SHOW VIEW',
};
const protect = path => run('powershell.exe', ['-NoProfile', '-File', resolve('scripts/protect-local-secrets.ps1'), '-Paths', resolve(path)]);
function mysql(url, query) {
  return run(join(bin, 'mysql.exe'), ['--no-defaults','--protocol=tcp','--host=127.0.0.1','--port=3306','--user='+decodeURIComponent(url.username),'-N','-B','cohortos'], {
    env: { ...process.env, MYSQL_PWD: decodeURIComponent(url.password) }, input: query,
  }).toString().trim();
}

function provision() {
  const runtime = runtimeConfiguration();
  if (runtime.NODE_ENV !== 'development') throw Error('Provisioning requires the local development environment.');
  const current = localDatabaseUrl(runtime.DATABASE_URL);
  let roles = roleConfiguration();
  if (current.username === names.DATABASE_APP_URL && roles) {
    for (const key of Object.keys(names)) mysql(localDatabaseUrl(roles[key]), 'SELECT 1;');
    console.log('Existing database roles are accessible.');
    return;
  }
  const admin = localDatabaseUrl(process.env.DATABASE_ADMIN_URL || runtime.DATABASE_URL);
  if (admin.username !== 'root') throw Error('Supply an authorized local root connection through DATABASE_ADMIN_URL for initial provisioning.');
  const hasTables = mysql(admin, "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='cohortos';") !== '0';

  // Preserve a complete encrypted snapshot before changing the login configuration.
  if (!roles) {
    if (hasTables) backup(admin.href);
    const existing = mysql(admin, "SELECT COUNT(*) FROM mysql.user WHERE User IN ('cohortos_app','cohortos_migration','cohortos_backup');");
    if (existing !== '0') throw Error('Database role names already exist. Review the existing accounts before provisioning.');
    mkdirSync('.private', { recursive: true });
    roles = Object.fromEntries(Object.entries(names).map(([key, name]) => [key, `mysql://${name}:${randomBytes(32).toString('hex')}@127.0.0.1:3306/cohortos`]));
    writeFileSync(rolesFile, '', { flag: 'wx', mode: 0o600 });
    protect(rolesFile);
    writeFileSync(rolesFile, Object.entries(roles).map(([key, value]) => `${key}=${value}`).join('\n') + '\n');
  }
  for (const [key, name] of Object.entries(names)) {
    const url = localDatabaseUrl(roles[key]);
    const password = decodeURIComponent(url.password);
    if (url.username !== name || !/^[a-f0-9]{64}$/.test(password)) throw Error('Invalid provisioned role configuration.');
    mysql(admin, `CREATE USER IF NOT EXISTS '${name}'@'127.0.0.1' IDENTIFIED BY '${password}'; GRANT ${grants[key]} ON cohortos.* TO '${name}'@'127.0.0.1';`);
    if (mysql(url, 'SELECT 1;') !== '1') throw Error('Database role connection verification failed.');
  }
  const app = localDatabaseUrl(roles.DATABASE_APP_URL);
  if (!mysql(app, 'SELECT CURRENT_USER();').startsWith('cohortos_app@')) throw Error('Unexpected application database principal.');
  // Verify the existing schema can be backed up by the separate read-only account before switching the runtime.
  if (hasTables) backup();
  const text = readFileSync(apiEnvFile, 'utf8');
  const updated = text.replace(/^DATABASE_URL=.*$/m, `DATABASE_URL="${roles.DATABASE_APP_URL}"`);
  if (updated === text) throw Error('Application database URL was not replaced.');
  const temp = apiEnvFile + '.phase06';
  if (existsSync(temp)) throw Error('A previous credential update is pending. Review the protected temporary file.');
  writeFileSync(temp, '', { flag: 'wx', mode: 0o600 });
  protect(temp);
  writeFileSync(temp, updated);
  renameSync(temp, apiEnvFile);
  console.log('Application, migration and backup database roles provisioned.');
}

try { provision(); } catch (error) {
  console.error('Local database provisioning failed:', error instanceof Error ? error.message.replace(/mysql:\/\/\S+/g, '[private]') : 'Unknown failure');
  process.exitCode = 1;
}
