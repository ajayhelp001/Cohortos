import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

type Reader = Pick<Prisma.TransactionClient, 'tenantPlanAssignment'>;
export async function planFeatureAvailable(db: Reader, tenantId: string, featureKey: string) {
  const now = new Date();
  const assignment = await db.tenantPlanAssignment.findFirst({ where: {
    tenantId, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
  }, orderBy: { effectiveFrom: 'desc' }, select: { planVersion: { select: {
    status: true, entitlements: { where: { featureKey }, select: { state: true } },
  } } } });
  // Preserve legacy access only for academies that have never had a plan.
  // A lapsed assignment must not silently regain every feature.
  if (!assignment) {
    const prior = await db.tenantPlanAssignment.findFirst({ where: { tenantId }, select: { id: true } });
    return !prior;
  }
  const entitlement = assignment.planVersion.entitlements[0];
  return assignment.planVersion.status === 'PUBLISHED' && !!entitlement &&
    ['INCLUDED', 'ELIGIBLE'].includes(entitlement.state);
}
export async function requirePlanFeature(db: Reader, tenantId: string, featureKey: string) {
  if (!await planFeatureAvailable(db, tenantId, featureKey))
    throw new ForbiddenException('This action is not available on the academy plan.');
}
// Call as the first database operation in a write transaction. Plan assignment
// takes the same tenant row lock, so the write and downgrade have one order.
export async function requireLockedPlanFeature(tx: Prisma.TransactionClient, tenantId: string, featureKey: string) {
  const rows = await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM Tenant WHERE id=${tenantId} FOR UPDATE`;
  if (!rows.length) throw new ForbiddenException('Academy unavailable.');
  await requirePlanFeature(tx, tenantId, featureKey);
}
export async function currentPlan(db: Reader, tenantId: string) {
  const now = new Date();
  const assignment = await db.tenantPlanAssignment.findFirst({ where: {
    tenantId, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
  }, orderBy: { effectiveFrom: 'desc' }, select: { effectiveFrom: true, planVersion: { select: {
    name: true, version: true, status: true, monthlyRatePaise: true, plan: { select: { code: true } },
    entitlements: { select: { featureKey: true, state: true } },
  } } } });
  return assignment?.planVersion.status === 'PUBLISHED' ? {
    name: assignment.planVersion.name, code: assignment.planVersion.plan.code,
    version: assignment.planVersion.version, monthlyRatePaise: assignment.planVersion.monthlyRatePaise, effectiveFrom: assignment.effectiveFrom,
    features: assignment.planVersion.entitlements,
  } : null;
}

export async function hasPlanHistory(db: Reader, tenantId: string) {
  return !!await db.tenantPlanAssignment.findFirst({ where: { tenantId }, select: { id: true } });
}
