import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE, createAutoShutter } from '../lib/auto-shutter.js';

const STEP_MS = 120;

// なめらかな模様を1枚の写真に見立てる。番号が違えば別の写真になる。
function photo(number) {
  const wave = (k) => Math.sin(number * 12.9898 + k * 78.233) * 43758.5453 % 1;
  const waves = Array.from({ length: 8 }, (_, k) => [wave(k) * 0.35, wave(k + 20) * 0.35, wave(k + 40) * 6.28]);
  return (x, y) => 120 + 9 * waves.reduce((sum, [fx, fy, phase]) => sum + Math.sin(fx * x + fy * y + phase), 0);
}

const sample = (picture, { dx = 0, dy = 0, gain = 1 } = {}) =>
  Float32Array.from({ length: SAMPLE.width * SAMPLE.height }, (_, i) =>
    picture((i % SAMPLE.width) + dx, Math.floor(i / SAMPLE.width) + dy) * gain);

// 1コマずつ渡し、返ってきた合図を並べる。
function run(shutter, frames, start = 0) {
  return frames.map((frame, i) => shutter.push(frame, start + i * STEP_MS));
}
const repeat = (frame, seconds) => Array(Math.round((seconds * 1000) / STEP_MS)).fill(frame);
const shots = (signals) => signals.filter((signal) => signal === 'shoot').length;

test('止まってから約1秒で1回だけ撮り、そのまま止まっていても撮り直さない', () => {
  const signals = run(createAutoShutter(), repeat(sample(photo(1)), 6));
  const at = signals.indexOf('shoot') * STEP_MS;
  assert.ok(at >= 800 && at <= 1200, `${at} ms`);
  assert.equal(shots(signals), 1);
  assert.equal(signals.at(-1), 'next');
  assert.ok(signals.includes('hold'));
});

test('フィルムを送っている間は撮らず、次のコマで止まれば撮る', () => {
  const shutter = createAutoShutter();
  const first = run(shutter, repeat(sample(photo(1)), 2));
  const sliding = Array.from({ length: 30 }, (_, i) => sample(photo(1), { dx: 3 * (i + 1) }));
  const moving = run(shutter, sliding, 2000);
  const second = run(shutter, repeat(sample(photo(2)), 2), 6000);
  assert.deepEqual([shots(first), shots(moving), shots(second)], [1, 0, 1]);
});

test('手持ちのわずかな揺れは止まっているとみなす', () => {
  const swaying = Array.from({ length: 30 }, (_, i) =>
    sample(photo(3), { dx: 0.3 * Math.sin(i * 0.6), dy: 0.3 * Math.cos(i * 0.5) }));
  assert.equal(shots(run(createAutoShutter(), swaying)), 1);
});

test('短く止まっただけでは撮らない', () => {
  const shutter = createAutoShutter();
  const signals = [1, 2, 3, 4].flatMap((n, k) => run(shutter, repeat(sample(photo(n)), 0.7), k * 840));
  assert.equal(shots(signals), 0);
});

test('何も写っていない光源や未露光のコマは撮らない', () => {
  const light = (x, y) => 250 - 0.03 * ((x - 24) ** 2 + (y - 16) ** 2); // 周辺がわずかに暗い
  assert.deepEqual(new Set(run(createAutoShutter(), repeat(sample(light), 3))), new Set(['aim']));
});

test('明るさが落ち着くまで待つ', () => {
  const shutter = createAutoShutter();
  const settling = Array.from({ length: 12 }, (_, i) => sample(photo(5), { gain: 1.8 * 0.93 ** i }));
  assert.equal(shots(run(shutter, settling)), 0);
  assert.equal(shots(run(shutter, repeat(sample(photo(5)), 2), 12 * STEP_MS)), 1);
});

test('コマとコマの間の線が写っている間は待ち、それでも動かなければ撮る', () => {
  const between = (x, y) => (x >= 20 && x < 23 ? 200 : x < 20 ? photo(1)(x + 28, y) : photo(2)(x - 23, y));
  const signals = run(createAutoShutter(), repeat(sample(between), 5));
  const at = signals.indexOf('shoot') * STEP_MS;
  assert.ok(at > 3000 && at < 4000, `${at} ms`);
  assert.ok(!signals.slice(0, 20).includes('hold'));
  const turned = run(createAutoShutter(), repeat(sample((x, y) => between(y + 8, x)), 2.5));
  assert.equal(shots(turned), 0);
});

test('フィルムかどうか疑わしいときは、長く待ってから撮る', () => {
  const shutter = createAutoShutter();
  const signals = repeat(sample(photo(4)), 5).map((frame, i) => shutter.push(frame, i * STEP_MS, { doubtful: true }));
  assert.ok(signals.indexOf('shoot') * STEP_MS > 3000);
});

test('手動で撮ったコマを、続けて自動で撮らない', () => {
  const shutter = createAutoShutter();
  run(shutter, repeat(sample(photo(6)), 0.5));
  shutter.skip(sample(photo(6)));
  assert.equal(shots(run(shutter, repeat(sample(photo(6)), 3), 600)), 0);
  assert.equal(shots(run(shutter, repeat(sample(photo(7)), 2), 4000)), 1);
});

test('手動で撮った直後に次のコマへ進めても、次のコマを自動で撮る', () => {
  const shutter = createAutoShutter();
  run(shutter, repeat(sample(photo(6)), 0.5));
  shutter.skip(sample(photo(6)));
  assert.equal(shots(run(shutter, repeat(sample(photo(7)), 2), 1500)), 1);
});

test('中断した後は、止まっている時間を数え直す', () => {
  const shutter = createAutoShutter();
  run(shutter, repeat(sample(photo(8)), 0.6));
  const signals = run(shutter, repeat(sample(photo(8)), 2), 30_000);
  assert.ok(signals.indexOf('shoot') * STEP_MS >= 800);
});
