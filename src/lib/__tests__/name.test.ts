import assert from 'node:assert/strict';
import { test } from 'node:test';

import { netWorthLabel, pageTitle, possessive } from '../name';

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

test('pageTitle puts the name on both tabs the same way', () => {
  assert.equal(pageTitle('Net Worth', undefined), 'Net Worth');
  assert.equal(pageTitle('Spending', '  '), 'Spending');
  assert.equal(pageTitle('Net Worth', ' Alex '), 'Alex’s Net Worth');
  assert.equal(pageTitle('Spending', 'James'), 'James’ Spending');
});
