import assert from 'node:assert/strict';
import { estimateGstPaise } from '../src/invoice-tax';

assert.equal(estimateGstPaise(0, 1800), 0);
assert.equal(estimateGstPaise(1000, 1800), 180);
assert.equal(estimateGstPaise(1003, 1800), 181);
assert.equal(estimateGstPaise(1, 5000), 1);
assert.throws(() => estimateGstPaise(-1, 1800));
assert.throws(() => estimateGstPaise(100, 10001));
console.log('Invoice GST preview integer-paise rounding passed');
