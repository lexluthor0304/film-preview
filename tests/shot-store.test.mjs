import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHOT_TTL_MS, isExpired, mergeShots, restoreShots, shotFileName } from '../lib/shot-store.js';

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

test('削除を取り消しても番号が重ならず、撮った順に並ぶ', () => {
  const shot = (createdAt, number) => ({ id: `s${createdAt}`, createdAt, number });
  const numbers = (shots) => shots.map((s) => [s.createdAt, s.number]);
  // 2枚目を消して2枚撮った後に取り消す。
  assert.deepEqual(
    numbers(restoreShots([shot(20, 2)], [shot(40, 3), shot(30, 2), shot(10, 1)])),
    [[40, 4], [30, 3], [20, 2], [10, 1]],
  );
  // すべて消して1枚撮った後に取り消す。
  assert.deepEqual(
    numbers(restoreShots([shot(20, 2), shot(10, 1)], [shot(30, 1)])),
    [[30, 3], [20, 2], [10, 1]],
  );
  // 番号が重ならなければ、ほかの写真は元のまま。
  const current = [shot(30, 3), shot(10, 1)];
  const restored = restoreShots([shot(20, 2)], current);
  assert.deepEqual(numbers(restored), [[30, 3], [20, 2], [10, 1]]);
  assert.ok(current.every((s) => restored.includes(s)));
});

test('ファイル名は日付と番号の順に並び、番号のないコンタクトシートと区別できる', () => {
  const createdAt = new Date(2027, 0, 5, 9, 30).getTime();
  const jpeg = { type: 'image/jpeg' };
  assert.equal(shotFileName({ createdAt, number: 7, blob: jpeg }), 'negative-viewer-2027-01-05-007.jpg');
  assert.equal(shotFileName({ createdAt, number: 36, blob: { type: 'image/png' } }), 'negative-viewer-2027-01-05-036.png');
  assert.equal(shotFileName({ createdAt, blob: jpeg }), 'negative-viewer-2027-01-05-contact-sheet.jpg');
});
