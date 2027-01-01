import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOT_TTL_MS, isExpired, mergeShots, shotFileName } from '../lib/shot-store.js';

test('保管期限を過ぎた写真だけを期限切れとする', () => {
  const now = 1_800_000_000_000;
  assert.equal(isExpired({ createdAt: now }, now), false);
  assert.equal(isExpired({ createdAt: now - SHOT_TTL_MS }, now), false);
  assert.equal(isExpired({ createdAt: now - SHOT_TTL_MS - 1 }, now), true);
});

test('復元した写真と撮影中の写真を重複なく新しい順に並べる', () => {
  const shot = (id, createdAt) => ({ id, createdAt });
  const merged = mergeShots([shot('a', 1), shot('c', 3)], [shot('b', 2), shot('a', 1)]);
  assert.deepEqual(merged.map((s) => s.id), ['c', 'b', 'a']);
});

test('ファイル名は日付と番号の順に並び、番号のないコンタクトシートと区別できる', () => {
  const createdAt = new Date(2027, 0, 5, 9, 30).getTime();
  const jpeg = { type: 'image/jpeg' };
  assert.equal(shotFileName({ createdAt, number: 7, blob: jpeg }), 'negative-viewer-2027-01-05-007.jpg');
  assert.equal(shotFileName({ createdAt, number: 36, blob: { type: 'image/png' } }), 'negative-viewer-2027-01-05-036.png');
  assert.equal(shotFileName({ createdAt, blob: jpeg }), 'negative-viewer-2027-01-05-contact-sheet.jpg');
});
