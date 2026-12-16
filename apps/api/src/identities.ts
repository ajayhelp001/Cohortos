import type { IdentityKind, Prisma } from '@prisma/client';

// Lock the academy/type row until its owning registration commits or rolls back.
export async function issueId(
  tx: Prisma.TransactionClient,
  tenantId: string,
  kind: IdentityKind,
  memberId: string | null,
) {
  const tenant = await tx.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { slug: true } });
  await tx.$executeRaw`INSERT INTO IdentityCounter (tenantId,kind,lastNumber)
    VALUES (${tenantId},${kind},1)
    ON DUPLICATE KEY UPDATE lastNumber=lastNumber+1`;
  const counter = await tx.identityCounter.findUniqueOrThrow({
    where: { tenantId_kind: { tenantId, kind } },
  });
  const number = counter.lastNumber;
  const code = [tenant.slug.toUpperCase(), kind, String(number).padStart(4, '0')].join('-');
  await tx.publicIdentity.create({ data: { tenantId, kind, memberId, number, code } });
  return code;
}
