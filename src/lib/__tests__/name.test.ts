import assert from 'node:assert/strict';
import { test } from 'node:test';

import { netWorthLabel, possessive } from '../name';

test('possessive adds ’s, or just ’ after an s', () => {
  assert.equal(possessive('Alex'), 'Alex’s');
  assert.equal(possessive('James'), 'James’');
  assert.equal(possessive('CHRIS'), 'CHRIS’');
});

test('net worth label', () => {
  assert.equal(netWorthLabel(undefined), undefined);
  assert.equal(netWorthLabel('   '), undefined);
  assert.equal(netWorthLabel(' Alex '), 'Alex’s Net Worth');
  assert.equal(netWorthLabel('Mary   Beth'), 'Mary Beth’s Net Worth');
  assert.equal(netWorthLabel('Christopher'), 'Christopher’s Net Worth');
});
