import type { PrismaClient } from '@prisma/client';
import { ProductionGuardError } from './production-guard';

export async function assertRuntimeDatabase(db: PrismaClient) {
  const raw = process.env.DATABASE_URL || '';
  const url = URL.canParse(raw) ? new URL(raw) : null;
  const user = url ? decodeURIComponent(url.username) : '';
  const schema = url ? decodeURIComponent(url.pathname.slice(1)) : '';
  if (!url || url.protocol !== 'mysql:' || !user || user.toLowerCase() === 'root' || !url.password || !/^[A-Za-z0-9_-]+$/.test(schema)) {
    throw new ProductionGuardError('API startup blocked: configure a dedicated password-protected runtime database account.');
  }
  const principals = await db.$queryRaw<{ principal: string; schemaName: string }[]>`SELECT CURRENT_USER() AS principal, DATABASE() AS schemaName`;
  if (principals.length !== 1 || principals[0].principal.split('@')[0] !== user || principals[0].schemaName !== schema) {
    throw new ProductionGuardError('API startup blocked: unexpected runtime database principal or schema.');
  }
  const rows = await db.$queryRaw<Record<string, string>[]>`SHOW GRANTS`;
  const allowed = new Set(['SELECT', 'INSERT', 'UPDATE', 'DELETE']);
  const granted = new Set<string>();
  for (const row of rows) {
    const grant = Object.values(row)[0];
    const match = typeof grant === 'string' && /^GRANT ([A-Z, ]+) ON (.+?) TO /i.exec(grant);
    if (!match || /\bWITH GRANT OPTION\b/i.test(grant)) {
      throw new ProductionGuardError('API startup blocked: runtime account has unsupported or excessive database privileges.');
    }
    const scope = match[2];
    const privileges = match[1].toUpperCase().split(',').map(value => value.trim());
    if (scope === '*.*' && privileges.length === 1 && privileges[0] === 'USAGE') continue;
    if (scope !== `\`${schema}\`.*` || privileges.some(value => !allowed.has(value))) {
      throw new ProductionGuardError('API startup blocked: runtime account has excessive database privileges.');
    }
    for (const privilege of privileges) granted.add(privilege);
  }
  if (granted.size !== allowed.size) {
    throw new ProductionGuardError('API startup blocked: runtime account lacks required data permissions.');
  }
}
