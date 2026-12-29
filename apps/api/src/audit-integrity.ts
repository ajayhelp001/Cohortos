import { createHash, randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const genesis = '0'.repeat(64);
const hex = (value: string | null) => value === null ? '~' : Buffer.from(value, 'utf8').toString('hex').toUpperCase();
const hashRow = (prior: string, scope: string, row: {
  id: string; actorId: string; action: string; createdAt: Date; oldValue: string | null; newValue: string | null;
}) => createHash('sha256').update([
  prior, hex(row.id), hex(scope), hex(row.actorId), hex(row.action),
  hex(row.createdAt.toISOString().slice(0, 23) + '000'), hex(row.oldValue), hex(row.newValue),
].join('|')).digest('hex');

export class AuditIntegrityError extends Error {
  constructor(public readonly scope: string, public readonly rowId: string | null, message: string) {
    super(message);
  }
}

export async function verifyAuditChain(client: PrismaClient) {
  const heads = await client.auditChainHead.findMany({ orderBy: { scope: 'asc' } });
  const scopes = new Set(heads.map(head => head.scope));
  const academyScopes = await client.auditEvent.groupBy({ by: ['tenantId'] });
  for (const scope of academyScopes.map(group => group.tenantId))
    if (!scopes.has(scope)) throw new AuditIntegrityError(scope, null, 'Missing academy chain head.');
  if (await client.companyAuditEvent.count() && !scopes.has('#COMPANY'))
    throw new AuditIntegrityError('#COMPANY', null, 'Missing Company chain head.');
  let checkedCount = 0;
  for (const head of heads) {
    let prior = genesis;
    let ordinal = 0n;
    for (;;) {
      const rows = head.scope === '#COMPANY'
        ? await client.companyAuditEvent.findMany({ where: { ordinal: { gt: ordinal, lte: head.lastOrdinal } }, orderBy: { ordinal: 'asc' }, take: 500 })
        : await client.auditEvent.findMany({ where: { tenantId: head.scope, ordinal: { gt: ordinal, lte: head.lastOrdinal } }, orderBy: { ordinal: 'asc' }, take: 500 });
      if (!rows.length) break;
      for (const row of rows) {
        if (row.ordinal !== ordinal + 1n || row.prevHash !== prior || row.hash !== hashRow(prior, head.scope, row))
          throw new AuditIntegrityError(head.scope, row.id, 'Audit chain mismatch.');
        prior = row.hash;
        ordinal = row.ordinal;
        checkedCount++;
      }
    }
    if (ordinal !== head.lastOrdinal || prior !== head.lastHash)
      throw new AuditIntegrityError(head.scope, null, 'Audit chain head mismatch.');
  }
  return checkedCount;
}

export async function runAuditIntegrity(client: PrismaClient, scheduled = false, at = new Date()) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(at);
  const id = scheduled ? `nightly-${day}` : `manual-${randomUUID()}`;
  try {
    await client.auditIntegrityRun.create({ data: { id, status: 'RUNNING' } });
  } catch (error) {
    if (scheduled && typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002') {
      const existing = await client.auditIntegrityRun.findUnique({ where: { id }, select: { status: true, startedAt: true } });
      if (!existing || existing.status === 'PASSED') return null;
      if (existing.status === 'RUNNING') {
        const staleBefore = new Date(Date.now() - 6 * 60 * 60 * 1000);
        if (existing.startedAt >= staleBefore) return null;
        const expired = await client.auditIntegrityRun.updateMany({ where: { id, status: 'RUNNING', startedAt: existing.startedAt },
          data: { status: 'FAILED', finishedAt: new Date(), failureScope: '#JOB', failureRowId: null } });
        if (!expired.count) return null;
      }
      const claimed = await client.auditIntegrityRun.updateMany({ where: { id, status: 'FAILED' },
        data: { status: 'RUNNING', startedAt: new Date(), finishedAt: null, failureScope: null, failureRowId: null, checkedCount: 0 } });
      if (!claimed.count) return null;
    } else throw error;
  }
  try {
    const checkedCount = await verifyAuditChain(client);
    await client.auditIntegrityRun.update({ where: { id }, data: { status: 'PASSED', checkedCount, finishedAt: new Date() } });
    return { status: 'PASSED', checkedCount };
  } catch (error) {
    const failure = error instanceof AuditIntegrityError ? error : null;
    await client.auditIntegrityRun.update({ where: { id }, data: { status: 'FAILED', finishedAt: new Date(), failureScope: failure?.scope, failureRowId: failure?.rowId } });
    return { status: 'FAILED', checkedCount: 0 };
  }
}
