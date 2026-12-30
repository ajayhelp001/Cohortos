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
  // Older academies have no commercial assignment yet.
  if (!assignment) return true;
  const entitlement = assignment.planVersion.entitlements[0];
  return assignment.planVersion.status === 'PUBLISHED' && !!entitlement &&
    ['INCLUDED', 'ELIGIBLE'].includes(entitlement.state);
}
export async function requirePlanFeature(db: Reader, tenantId: string, featureKey: string) {
  if (!await planFeatureAvailable(db, tenantId, featureKey))
    throw new ForbiddenException('This action is not available on the academy plan.');
}
export async function currentPlan(db: Reader, tenantId: string) {
  const now = new Date();
  const assignment = await db.tenantPlanAssignment.findFirst({ where: {
    tenantId, effectiveFrom: { lte: now }, OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
  }, orderBy: { effectiveFrom: 'desc' }, select: { effectiveFrom: true, planVersion: { select: {
    name: true, version: true, status: true, plan: { select: { code: true } },
    entitlements: { select: { featureKey: true, state: true } },
  } } } });
  return assignment?.planVersion.status === 'PUBLISHED' ? {
    name: assignment.planVersion.name, code: assignment.planVersion.plan.code,
    version: assignment.planVersion.version, effectiveFrom: assignment.effectiveFrom,
    features: assignment.planVersion.entitlements,
  } : null;
}
