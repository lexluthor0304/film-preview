import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitRect, previewCrop } from '../lib/view-transform.js';

test('4:3の静止画から16:9の映像に写っていた範囲だけを切り出す', () => {
  assert.deepEqual(previewCrop(4032, 3024, 1920, 1080), { x: 0, y: 378, w: 4032, h: 2268 });
  assert.deepEqual(previewCrop(3024, 4032, 1080, 1920), { x: 378, y: 0, w: 2268, h: 4032 });
});

test('映像と同じ縦横比の静止画は切り取らない', () => {
  assert.deepEqual(previewCrop(3840, 2160, 1920, 1080), { x: 0, y: 0, w: 3840, h: 2160 });
});

test('撮影ガイドの範囲がプレビューと静止画で一致する', () => {
  const relative = (rect, w, h) => [rect.x / w, rect.y / h, rect.w / w, rect.h / h];
  const onScreen = relative(fitRect(1920, 1080, 3 / 2), 1920, 1080);
  const still = previewCrop(4032, 3024, 1920, 1080);
  const saved = relative(fitRect(still.w, still.h, 3 / 2), still.w, still.h);
  onScreen.forEach((v, i) => assert.ok(Math.abs(v - saved[i]) < 1e-9, `${v} と ${saved[i]} が一致しない`));
});

test('向きが違う静止画や寸法不明の映像では切り出し位置を推測しない', () => {
  assert.equal(previewCrop(4032, 3024, 1080, 1920), null);
  assert.equal(previewCrop(4032, 3024, 0, 0), null);
});
