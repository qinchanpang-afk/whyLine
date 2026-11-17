import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTimeline, SCAR_FILE, SCAR_LINE_TEXT } from '../src/repo-history.mjs';

const timeline = buildTimeline({ key: (id) => `K-${id}` });
const scarLine = (files) => (files[SCAR_FILE] ?? '').split('\n').findIndex((l) => l.trim() === SCAR_LINE_TEXT) + 1;

test('history spans about six months, oldest first', () => {
  assert.ok(timeline.length >= 30);
  const dates = timeline.map((c) => Date.parse(c.date));
  assert.deepEqual(dates, [...dates].sort((a, b) => a - b));
  assert.ok((dates.at(-1) - dates[0]) / 86_400_000 > 170);
});

test('the scar line appears exactly at the incident hotfix', () => {
  const hotfix = timeline.findIndex((c) => c.message.startsWith('K-pay-capture-backoff'));
  assert.equal(scarLine(timeline[hotfix - 1].files), 0);
  assert.ok(scarLine(timeline[hotfix].files) > 0);
  assert.match(timeline[hotfix].message, /K-ops-double-capture/);
});

test('later commits move the scar line (exercises re-anchoring)', () => {
  const positions = new Set(timeline.map((c) => scarLine(c.files)).filter(Boolean));
  assert.ok(positions.size >= 3, `expected the line to move, got ${[...positions]}`);
});

test('commit messages carry Jira keys', () => {
  const withKey = timeline.filter((c) => /^K-/.test(c.message));
  assert.ok(withKey.length / timeline.length > 0.6);
});
