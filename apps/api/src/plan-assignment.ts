import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export async function assignPlanVersion(tx: Prisma.TransactionClient, tenantId: string, planVersionId: string, actorId: string, reason: string) {
  const academy = await tx.tenant.findUnique({ where: { id: tenantId }, select: { id: true, slug: true } });
  if (!academy) throw new BadRequestException('Academy not found.');
  await tx.$queryRaw`SELECT id FROM Tenant WHERE id = ${tenantId} FOR UPDATE`;
  const version = await tx.planVersion.findUnique({ where: { id: planVersionId }, include: { plan: true } });
  if (!version || version.status !== 'PUBLISHED') throw new ConflictException('Choose a published plan version.');
  const now = new Date();
  const current = await tx.tenantPlanAssignment.findFirst({ where: { tenantId, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }] },
    orderBy: { effectiveFrom: 'desc' }, include: { planVersion: { include: { plan: true } } } });
  if (current?.planVersionId === version.id) throw new ConflictException('This plan version is already assigned.');
  if (current) await tx.tenantPlanAssignment.update({ where: { id: current.id }, data: { effectiveTo: now } });
  const assignment = await tx.tenantPlanAssignment.create({ data: { tenantId, planVersionId: version.id, assignedById: actorId, effectiveFrom: now } });
  await tx.companyAuditEvent.create({ data: { actorId, action: 'PLAN_ASSIGNED:' + academy.slug,
    oldValue: JSON.stringify(current ? { code: current.planVersion.plan.code, version: current.planVersion.version } : { code: null }),
    newValue: JSON.stringify({ code: version.plan.code, version: version.version, reason }) } });
  return { id: assignment.id, code: version.plan.code, version: version.version };
}
