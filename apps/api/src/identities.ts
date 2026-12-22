import type { IdentityKind, Prisma } from '@prisma/client';

// Lock the academy/type row until its owning registration commits or rolls back.
export async function issueId(
  tx: Prisma.TransactionClient,
  tenantId: string,
  kind: IdentityKind,
  memberId: string | null,
  firstChildRoll?: string,
  parentOrder = 1,
  requestedRoll?: string,
) {
  const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
  if (requestedRoll && (kind !== 'EID' || !/^\d{6}$/.test(requestedRoll) || requestedRoll === '000000'))
    throw new Error('Invalid requested student roll number');
  const requested = requestedRoll ? Number(requestedRoll) : null;
  if (requested !== null) {
    await tx.$executeRaw`INSERT INTO IdentityCounter (tenantId,kind,lastNumber)
      VALUES (${tenantId},${kind},${requested})
      ON DUPLICATE KEY UPDATE lastNumber=GREATEST(lastNumber,${requested})`;
  } else {
    await tx.$executeRaw`INSERT INTO IdentityCounter (tenantId,kind,lastNumber)
      VALUES (${tenantId},${kind},1)
      ON DUPLICATE KEY UPDATE lastNumber=lastNumber+1`;
  }
  const counter = await tx.identityCounter.findUniqueOrThrow({
    where: { tenantId_kind: { tenantId, kind } },
  });
  const number = requested ?? counter.lastNumber;
  if (kind === 'EID' && number > 999999) throw new Error('Student roll number capacity reached');
  const code = kind === 'EID'
    ? String(number).padStart(6, '0')
    : kind === 'PID' && firstChildRoll
      ? `${parentOrder === 1 ? 'P' : 'P' + parentOrder}-${firstChildRoll}`
      : [tenant.slug.toUpperCase(), kind, String(number).padStart(4, '0')].join('-');
  await tx.publicIdentity.create({ data: { tenantId, kind, memberId, number, code } });
  return code;
}
