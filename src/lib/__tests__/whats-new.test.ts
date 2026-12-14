import assert from 'node:assert/strict';
import { test } from 'node:test';

import { compareVersions, itemsFor, latestRelease, releaseToShow, RELEASES, type WhatsNewRelease } from '../whats-new';

const notes = (version: string): WhatsNewRelease => ({ version, items: [{ kind: 'new', where: '', title: version, text: '', picture: 'milestones' }] });
const releases = [notes('1.3.0'), notes('1.2.4')];

test('compares versions part by part', () => {
  assert.ok(compareVersions('1.2.4', '1.2.3') > 0);
  assert.ok(compareVersions('1.2.10', '1.2.9') > 0);
  assert.ok(compareVersions('1.2', '1.2.1') < 0);
  assert.equal(compareVersions('1.2.0', '1.2'), 0);
});

test('shows the notes once after an update that has them', () => {
  assert.equal(releaseToShow('1.2.4', '1.2.3', { freshInstall: false, releases })?.version, '1.2.4');
  assert.equal(releaseToShow('1.2.4', '1.2.4', { freshInstall: false, releases }), null);
});

test('never on a fresh install', () => {
  assert.equal(releaseToShow('1.2.4', null, { freshInstall: true, releases }), null);
});

test('someone updating from before this was added still sees it', () => {
  assert.equal(releaseToShow('1.2.4', null, { freshInstall: false, releases })?.version, '1.2.4');
});

test('a small fix with no notes shows nothing', () => {
  assert.equal(releaseToShow('1.2.5', '1.2.4', { freshInstall: false, releases }), null);
});

test('skipping a version still shows the newest notes since last time', () => {
  assert.equal(releaseToShow('1.2.5', '1.2.3', { freshInstall: false, releases })?.version, '1.2.4');
  assert.equal(releaseToShow('1.3.1', '1.2.3', { freshInstall: false, releases })?.version, '1.3.0');
});

test('going back to an older version shows nothing', () => {
  assert.equal(releaseToShow('1.2.4', '1.3.0', { freshInstall: false, releases }), null);
});

test('the real notes stay short', () => {
  for (const r of RELEASES) {
    assert.ok(r.items.length >= 1 && r.items.length <= 6, `${r.version} has ${r.items.length} items`);
    for (const item of r.items) assert.ok(item.text.length <= 110, `${item.title} is too long`);
  }
  assert.equal(latestRelease()?.version, RELEASES[0].version);
});

test('free users see the free changes first, Pro users see them as written', () => {
  const r: WhatsNewRelease = {
    version: '9.0.0',
    items: [
      { kind: 'new', where: '', title: 'A', text: '', picture: 'milestones', pro: true },
      { kind: 'new', where: '', title: 'B', text: '', picture: 'movers' },
      { kind: 'new', where: '', title: 'C', text: '', picture: 'debt-free', pro: true },
    ],
  };
  assert.deepEqual(itemsFor(r, true).map((i) => i.title), ['A', 'B', 'C']);
  assert.deepEqual(itemsFor(r, false).map((i) => i.title), ['B', 'A', 'C']);
});
