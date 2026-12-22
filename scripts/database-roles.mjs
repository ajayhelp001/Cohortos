import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

export const rolesFile = '.private/database-roles.env';
export const apiEnvFile = 'apps/api/.env';

export function localDatabaseUrl(value) {
  const url = URL.canParse(value || '') ? new URL(value) : null;
  if (!url || url.protocol !== 'mysql:' || !['localhost', '127.0.0.1'].includes(url.hostname) ||
      url.port !== '3306' || url.pathname !== '/cohortos') {
    throw Error('Expected the local XAMPP cohortos database on port 3306.');
  }
  return url;
}

export function runtimeConfiguration() {
  return parseEnv(readFileSync(apiEnvFile, 'utf8'));
}

export function roleConfiguration() {
  return existsSync(rolesFile) ? parseEnv(readFileSync(rolesFile, 'utf8')) : null;
}
