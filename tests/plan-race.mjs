import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

// Run only from the disposable MariaDB security harness.
export async function verifyPlanRace(db, output) {
  const load = createRequire(import.meta.url);
  const { assignPlanVersion } = load(resolve(output, 'plan-assignment.js'));
  const { requireLockedPlanFeature } = load(resolve(output, 'plan-entitlements.js'));
  const owner = await db.user.findFirstOrThrow({ where: { platformOwner: true }, select: { id: true } });
  const tenant = await db.tenant.create({ data: {
    slug: 'plan-race-fixture', name: 'Plan race fixture', displayName: 'Plan race fixture',
  } });
  const plan = await db.planCatalog.create({ data: { code: 'VERIFY_RACE', name: 'Plan race fixture' } });
  const allowed = await db.planVersion.create({ data: { planId: plan.id, version: 1, name: 'Allowed',
    status: 'PUBLISHED', createdById: owner.id,
    entitlements: { create: [{ featureKey: 'ONLINE_TESTS', state: 'INCLUDED' }] } } });
  const blocked = await db.planVersion.create({ data: { planId: plan.id, version: 2, name: 'Blocked',
    status: 'PUBLISHED', createdById: owner.id,
    entitlements: { create: [{ featureKey: 'ONLINE_TESTS', state: 'BLOCKED' }] } } });
  await db.$transaction(tx => assignPlanVersion(tx, tenant.id, allowed.id, owner.id, 'Initial race fixture'));

  let releaseWrite;
  let writeLocked;
  const writeHeld = new Promise(resolve => { writeLocked = resolve; });
  const writeGate = new Promise(resolve => { releaseWrite = resolve; });
  const write = db.$transaction(async tx => {
    await requireLockedPlanFeature(tx, tenant.id, 'ONLINE_TESTS');
    writeLocked();
    await writeGate;
  }, { timeout: 10000 });
  await writeHeld;
  let ownerFinished = false;
  const downgrade = db.$transaction(tx => assignPlanVersion(tx, tenant.id, blocked.id, owner.id, 'Downgrade after write'))
    .then(value => { ownerFinished = true; return value; });
  try {
    await wait(100);
    assert.equal(ownerFinished, false, 'Owner assignment must wait for the earlier write');
  } finally { releaseWrite(); }
  await Promise.all([write, downgrade]);

  await db.$transaction(tx => assignPlanVersion(tx, tenant.id, allowed.id, owner.id, 'Restore before reverse race'));
  let releaseOwner;
  let ownerLocked;
  const ownerHeld = new Promise(resolve => { ownerLocked = resolve; });
  const ownerGate = new Promise(resolve => { releaseOwner = resolve; });
  const assignFirst = db.$transaction(async tx => {
    await assignPlanVersion(tx, tenant.id, blocked.id, owner.id, 'Downgrade before new write');
    ownerLocked();
    await ownerGate;
  }, { timeout: 10000 });
  await ownerHeld;
  const lateWrite = db.$transaction(tx => requireLockedPlanFeature(tx, tenant.id, 'ONLINE_TESTS'), { timeout: 10000 })
    .then(() => 'allowed', error => error);
  releaseOwner();
  await assignFirst;
  assert.equal((await lateWrite)?.getStatus?.(), 403);
  console.log('Plan downgrade and new-write transaction ordering passed');
}
