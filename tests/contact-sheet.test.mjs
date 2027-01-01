import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sheetLayout } from '../lib/contact-sheet.js';

const columns = ({ frames }) => new Set(frames.map(({ x }) => Math.round(x))).size;

test('35mmの1本分は6コマずつ並び、重ならずに紙面に収まる', () => {
  const sheet = sheetLayout(36, 3 / 2);
  assert.equal(columns(sheet), 6);
  for (const [i, a] of sheet.frames.entries()) {
    assert.ok(a.x >= 0 && a.y >= 0 && a.x + a.w <= sheet.width && a.y + a.h <= sheet.height);
    for (const b of sheet.frames.slice(i + 1)) {
      assert.ok(a.x + a.w < b.x || b.x + b.w < a.x || a.y + a.h < b.y || b.y + b.h < a.y);
    }
  }
});

test('枚数が少なければ1列の数も減らす', () => {
  assert.deepEqual([2, 4, 5, 12, 13].map((count) => columns(sheetLayout(count, 1))), [2, 4, 4, 4, 6]);
});

test('枚数が多くても縦長でも、iPhoneで描ける大きさに収める', () => {
  for (const [count, aspect] of [[36, 9 / 16], [120, 3 / 2], [400, 1]]) {
    const { width, height, frames } = sheetLayout(count, aspect);
    assert.ok(width * height <= 16_000_000, `${width} x ${height}`);
    assert.ok(Math.abs(frames[0].w / frames[0].h - aspect) < 1e-9);
  }
});
