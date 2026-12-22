import { resolve } from 'node:path';
import { run } from './backup.mjs';
import { localDatabaseUrl, roleConfiguration } from './database-roles.mjs';

try {
  const role = roleConfiguration();
  const url = localDatabaseUrl(role?.DATABASE_MIGRATION_URL);
  if (url.username !== 'cohortos_migration') throw Error('Expected the dedicated migration account.');
  const result = run(process.execPath, [resolve('node_modules/prisma/build/index.js'), 'migrate', 'deploy'], {
    cwd: resolve('apps/api'), env: { ...process.env, DATABASE_URL: url.href },
  });
  process.stdout.write(result);
} catch (error) {
  console.error('Reviewed migration deployment failed:', error.message);
  process.exitCode = 1;
}
