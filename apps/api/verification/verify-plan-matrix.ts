import { strict as assert } from 'node:assert';
import { BadRequestException } from '@nestjs/common';
import { checkedPlanDraft, fixedStates } from '../src/plan-catalogue.controller';

const entitlements = Object.entries(fixedStates).map(([featureKey, states]) => ({
  featureKey, state: states.STANDARD,
}));
const input = { name: 'Standard', publicDescription: 'Verification only', entitlements };

const switchOff = (featureKey: string) => ({ ...input, entitlements: entitlements.map(row =>
  row.featureKey === featureKey ? { ...row, state: 'BLOCKED' } : row) });

for (const feature of ['ATTENDANCE', 'FEES', 'RESULTS', 'ONLINE_TESTS']) {
  const result = checkedPlanDraft('STANDARD', switchOff(feature));
  assert.equal(result.entitlements.find(row => row.featureKey === feature)?.state, 'BLOCKED');
}
assert.throws(() => checkedPlanDraft('STANDARD', switchOff('STUDENT_RECORDS')), BadRequestException);
assert.throws(() => checkedPlanDraft('STANDARD', switchOff('SMS_2FACTOR')), BadRequestException);
const basic = { ...input, name: 'Basic', entitlements: Object.entries(fixedStates).map(([featureKey, states]) => ({ featureKey, state: states.BASIC })) };
assert.throws(() => checkedPlanDraft('BASIC', { ...basic, entitlements: basic.entitlements.map(row =>
  row.featureKey === 'ONLINE_TESTS' ? { ...row, state: 'BLOCKED' } : row) }), BadRequestException);
assert.throws(() => checkedPlanDraft('STANDARD', { ...input, entitlements: entitlements.slice(1) }), BadRequestException);
console.log('Plan feature-switch validation passed');
