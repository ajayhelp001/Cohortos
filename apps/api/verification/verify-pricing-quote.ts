import { strict as assert } from 'node:assert';
import { monthDays, quoteLines, previewDiscount } from '../src/pricing-quote';

const month = monthDays('2026-12');
assert.equal(month.count, 31);
assert.equal(month.days[0].start.toISOString(), '2026-11-30T18:30:00.000Z');
const assignment = { id: 'assignment-1', planVersionId: 'version-1', effectiveFrom: month.start,
  effectiveTo: null, planVersion: { version: 1, name: 'Standard', monthlyRatePaise: 100000,
    status: 'PUBLISHED', plan: { code: 'STANDARD' } } };
const counts = Array.from({ length: 31 }, (_, index) => index < 15 ? 2 : 1);
const ready = quoteLines(month.days, counts, [assignment]);
assert.equal(ready.status, 'READY');
assert.equal(ready.lines[0].planVersionId, 'version-1');
assert.equal(ready.lines[0].studentDays, 46);
assert.equal(ready.totalPaise, 148387);
const noPlan = quoteLines(month.days, counts, []);
assert.equal(noPlan.status, 'BLOCKED');
assert.equal(noPlan.totalPaise, null);
const unpriced = quoteLines(month.days, counts, [{ ...assignment, planVersion: { ...assignment.planVersion, monthlyRatePaise: null } }]);
assert.equal(unpriced.status, 'BLOCKED');
const midDay = quoteLines(month.days, counts, [{ ...assignment, effectiveFrom: new Date(+month.days[0].start + 60_000) }]);
assert.equal(midDay.status, 'BLOCKED');
const february = monthDays('2028-02');
assert.equal(february.count, 29);
assert.throws(() => monthDays('0001-01'));
const overlapping = quoteLines(month.days, counts, [assignment, { ...assignment, id: 'assignment-2', planVersionId: 'version-2' }]);
assert.equal(overlapping.status, 'BLOCKED');
console.log('Pricing quote arithmetic and blockers verified.');

const april = monthDays('2026-04');
const standard = {...assignment,effectiveFrom:april.start,planVersion:{...assignment.planVersion,monthlyRatePaise:1000}};
const example = quoteLines(april.days,april.days.map((_,i)=>i<15?500:600),[standard]);
assert.equal(example.totalPaise,550000);
const [saving]=previewDiscount(example.lines,[standard],['STANDARD'],20);
assert.equal(saving,110000);
assert.equal(example.totalPaise-saving,440000);
assert.deepEqual(previewDiscount([{planVersionId:standard.planVersionId,amountPaise:5},{planVersionId:'other',amountPaise:999}], [standard],['STANDARD'],10),[1,0]);
console.log('Full month, eligible lines and half-paise rounding passed');
