import 'dotenv/config';
import { strict as assert } from 'node:assert';
import { randomUUID } from 'node:crypto';
import { ForbiddenException } from '@nestjs/common';
import { db } from '../src/access';
import { currentPlan, requirePlanFeature } from '../src/plan-entitlements';
import { assignPlanVersion } from '../src/plan-assignment';

const rolledBack = Symbol('plan verification rollback');
async function main() { try {
  await db.$transaction(async tx => {
    const owner = await tx.user.findFirstOrThrow({ where: { platformOwner: true }, select: { id: true } });
    const academies = await tx.tenant.findMany({ orderBy: { id: 'asc' }, take: 2, select: { id: true } });
    assert.equal(academies.length, 2);
    const [first, second] = academies;
    assert.equal(await currentPlan(tx, first.id), null);
    await requirePlanFeature(tx, first.id, 'ONLINE_TESTS');
    await requirePlanFeature(tx, second.id, 'ONLINE_TESTS');
    const plan = await tx.planCatalog.create({ data: { id: randomUUID(), code: 'VERIFY_PLAN', name: 'Verification' } });
    const basic = await tx.planVersion.create({ data: { id: randomUUID(), planId: plan.id, version: 1,
      name: 'Basic verification', status: 'PUBLISHED', createdById: owner.id,
      entitlements: { create: [{ featureKey: 'ONLINE_TESTS', state: 'PREVIEW_ONLY' }] } } });
    const standard = await tx.planVersion.create({ data: { id: randomUUID(), planId: plan.id, version: 2,
      name: 'Standard verification', status: 'PUBLISHED', createdById: owner.id,
      entitlements: { create: [{ featureKey: 'ONLINE_TESTS', state: 'INCLUDED' }] } } });
    const assigned = await assignPlanVersion(tx, first.id, basic.id, owner.id, 'Initial verification plan');
    assert.equal(assigned.version, 1);
    await assert.rejects(requirePlanFeature(tx, first.id, 'ONLINE_TESTS'), ForbiddenException);
    await requirePlanFeature(tx, second.id, 'ONLINE_TESTS');
    assert.equal((await currentPlan(tx, first.id))?.version, 1);
    const changed = await assignPlanVersion(tx, first.id, standard.id, owner.id, 'Upgrade verification plan');
    assert.equal(changed.version, 2);
    assert.equal(await tx.tenantPlanAssignment.count({ where: { tenantId: first.id, effectiveTo: { not: null } } }), 1);
    await requirePlanFeature(tx, first.id, 'ONLINE_TESTS');
    assert.equal((await currentPlan(tx, first.id))?.version, 2);
    throw rolledBack;
  });
} catch (error) {
  if (error !== rolledBack) throw error;
  console.log('Plan isolation, downgrade, upgrade and rollback passed');
} finally {
  await db.$disconnect();
} }
void main().catch(error => { console.error(error); process.exitCode = 1; });
