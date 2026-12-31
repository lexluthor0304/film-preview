import { test } from 'node:test';
import assert from 'node:assert/strict';
import { partAt, scrollFor, zoomLevels } from '../lib/photo-zoom.js';

const phone = { width: 390, height: 654 };

test('拡大すると写真の1画素が画面の1画素に重なる', () => {
  const { fit, close, max } = zoomLevels(phone, { width: 4032, height: 3024 }, 3);
  assert.equal(fit, 390 / 4032);
  assert.equal(close, 1 / 3);
  assert.equal(max, 4 / 3);
});

test('小さい写真でも、拡大すれば必ず2倍以上に見える', () => {
  const { fit, close } = zoomLevels(phone, { width: 1080, height: 1920 }, 3);
  assert.ok(close > 1 / 3);
  assert.equal(close, fit * 2);
  const tiny = zoomLevels({ width: 2560, height: 1300 }, { width: 640, height: 480 }, 1);
  assert.ok(tiny.max >= tiny.close && tiny.close > tiny.fit);
});

test('触れた部分は、拡大しても指の下から動かない', () => {
  for (const [at, scroll, from, to] of [[100, 0, 390, 1344], [300, 250, 900, 1300], [195, 400, 1344, 2100]]) {
    const part = partAt(at, 390, from, scroll);
    const moved = scrollFor(part, at, 390, to);
    assert.ok(Math.abs(partAt(at, 390, to, moved) - part) < 1e-9);
  }
});

test('画面より小さい辺は中央に置き、余白に触れたときは写真の端とみなす', () => {
  assert.equal(partAt(195, 390, 200, 0), 0.5);
  assert.equal(partAt(10, 390, 200, 0), 0);
  assert.equal(partAt(380, 390, 200, 0), 1);
});
