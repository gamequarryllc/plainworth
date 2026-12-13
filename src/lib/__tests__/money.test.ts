import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sharePercents } from '../money';

test('sharePercents adds up to exactly 100%', () => {
  assert.deepEqual(sharePercents([0.8987, 0.0555, 0.0306, 0.0152]), ['90%', '6%', '3%', '1%']);
  assert.deepEqual(sharePercents([1 / 3, 1 / 3, 1 / 3]), ['34%', '33%', '33%']);
  assert.deepEqual(sharePercents([0.5, 0.5]), ['50%', '50%']);
});

test('sharePercents shows a sliver as <1%', () => {
  assert.deepEqual(sharePercents([0.998, 0.002]), ['100%', '<1%']);
});
