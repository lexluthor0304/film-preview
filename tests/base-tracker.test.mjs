import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBaseTracker } from '../lib/base-tracker.js';
import { trackFilmBase, unlockCameraColor, lockCameraColor } from '../lib/camera-calibration.js';
import { brighterShare, detectBase, looksLikeBwFilm } from '../lib/sample-base.js';

const SIZE = 125;
function frame(pixel) {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) data.set([...pixel(x, y), 255], (y * SIZE + x) * 4);
  return { data, width: SIZE, height: SIZE };
}

// 上下に光源、その内側に片縁、中央に画像がある横向きの胶片。
const strip = ({ light = [255, 255, 255], base = [220, 150, 90], image = (x) => [90 + (x % 30), 60, 30] }) =>
  frame((x, y) => (y < 25 || y >= 100 ? light : y < 40 || y >= 85 ? base : image(x)));
const film = strip({});
const filmOnly = frame((x, y) => (y < 20 || y >= 105 ? [220, 150, 90] : [90 + (x % 30), 60, 30]));
const desk = frame(() => [74, 60, 50]);
const overexposed = frame(() => [255, 255, 255]);
const FILM_BASE = { r: 220, g: 150, b: 90 };
const DESK = { r: 74, g: 60, b: 50 };

function run(tracker, scene, limit) {
  for (let count = 1; count <= limit; count++) {
    const event = tracker.push(scene);
    if (event) return { ...event, count };
  }
  return null;
}

// 机の色を片基として保持し、露出まで固定してしまった状態。
function heldOnDesk() {
  const tracker = createBaseTracker('color');
  assert.equal(run(tracker, desk, 40).type, 'base');
  assert.equal(run(tracker, desk, 40).type, 'lock');
  tracker.lockDone(true);
  assert.equal(run(tracker, desk, 40).type, 'base');
  assert.equal(run(tracker, desk, 40), null);
  return tracker;
}

test('光源に接した片基はすぐに採用し、露出の固定を求める', () => {
  const tracker = createBaseTracker('color');
  const found = run(tracker, film, 40);
  assert.equal(found.type, 'base');
  assert.deepEqual(found.base, FILM_BASE);
  assert.equal(found.lit, true);
  assert.equal(found.replaced, false);
  assert.ok(found.count <= 5, `${found.count} フレーム`);
  assert.equal(run(tracker, film, 3).type, 'lock');
});

test('カメラを起動してから胶片を入れても、机の色を採用しない', () => {
  const tracker = createBaseTracker('color');
  assert.equal(run(tracker, desk, 14), null);
  const found = run(tracker, film, 40);
  assert.deepEqual(found.base, FILM_BASE);
  assert.equal(found.replaced, false);
});

test('光源が見えない胶片も、しばらく変わらなければ採用する', () => {
  const found = run(createBaseTracker('color'), filmOnly, 40);
  assert.deepEqual(found.base, FILM_BASE);
  assert.equal(found.lit, false);
  assert.ok(found.count >= 15);
});

test('誤って採用した机の色は、胶片が写ると差し替える', () => {
  const tracker = createBaseTracker('color');
  assert.deepEqual(run(tracker, desk, 40).base, DESK);
  const found = run(tracker, film, 10);
  assert.equal(found.type, 'base');
  assert.deepEqual(found.base, FILM_BASE);
  assert.equal(found.replaced, true);
});

test('机に合わせて固定した露出は、胶片が写ると解除して測り直す', () => {
  const tracker = heldOnDesk();
  const again = run(tracker, film, 10);
  assert.deepEqual([again.type, again.keep], ['search', false]);
  assert.deepEqual(run(tracker, film, 40).base, FILM_BASE);
});

test('固定した露出で画面が真っ白になったら、解除して探し直す', () => {
  const tracker = heldOnDesk();
  const again = run(tracker, overexposed, 10);
  assert.deepEqual([again.type, again.keep], ['search', true]);
  assert.deepEqual(run(tracker, film, 40).base, FILM_BASE);
});

test('白飛びした画面に不安定な候補が残っていても、探し直す', () => {
  const tracker = heldOnDesk();
  let again = null;
  for (let i = 0; i < 12 && !again; i++) {
    // 飽和の境目にある画像の一部が、フレームごとに違う色の候補になる。
    const shade = [246, 236, 226][i % 3];
    again = tracker.push(strip({ base: [255, 240, 190], image: () => [shade, shade - 90, shade - 150] }));
  }
  assert.equal(again?.type, 'search');
});

test('正しい片基は、画像だけや白い光源だけが写っても保持する', () => {
  const tracker = createBaseTracker('color');
  assert.equal(run(tracker, film, 40).type, 'base');
  assert.equal(run(tracker, film, 40).type, 'lock');
  tracker.lockDone(false);
  assert.equal(run(tracker, frame(() => [150, 95, 50]), 60), null);
  assert.equal(run(tracker, overexposed, 60), null);
  assert.equal(run(tracker, film, 60), null);
});

test('保持中の片基が写っているかどうかを、フレームごとに知らせる', () => {
  const tracker = createBaseTracker('color');
  assert.equal(tracker.inView, false);
  run(tracker, film, 40);
  tracker.push(film);
  assert.equal(tracker.inView, true);
  tracker.push(desk);
  assert.equal(tracker.inView, false);
  tracker.push(film);
  assert.equal(tracker.inView, true);
});

test('露出を固定できないカメラの明るさの変化では差し替えない', () => {
  const tracker = createBaseTracker('color');
  const dim = { light: [205, 205, 205], base: [160, 105, 60], image: (x) => [60 + (x % 20), 40, 20] };
  assert.equal(run(tracker, strip(dim), 40).type, 'base');
  assert.equal(run(tracker, strip(dim), 40).type, 'lock');
  tracker.lockDone(false);
  assert.equal(run(tracker, strip({ base: [200, 135, 80] }), 60), null);
});

test('近くに白い紙があっても、暗すぎる候補を光源に接した片基とみなさない', () => {
  const paper = frame((x) => (x < 45 ? [240, 240, 238] : [74, 60, 50]));
  assert.equal(detectBase(paper).lit, false);
  assert.equal(run(createBaseTracker('color'), paper, 40), null);
});

test('露出過多の画面では、画像の一部を片基と取り違えない', () => {
  // 片縁は赤が飽和して検出できず、画像の濃い部分だけが候補に残る。
  const scene = strip({ base: [255, 225, 150], image: () => [225, 140, 80] });
  const candidate = detectBase(scene);
  assert.deepEqual(candidate.base, { r: 225, g: 140, b: 80 });
  assert.ok(brighterShare(scene, candidate.base, 'color', candidate.lit) > 0.06);
  assert.equal(run(createBaseTracker('color'), scene, 40), null);
});

test('白黒フィルムをカラーのまま写すと、切り替えを案内する', () => {
  const bwFilm = strip({ base: [205, 206, 208], image: (x) => [40 + x, 40 + x, 41 + x] });
  const hint = run(createBaseTracker('color'), bwFilm, 40);
  assert.deepEqual([hint.type, hint.hint], ['hint', 'bwFilm']);
  assert.ok(hint.count <= 12);
  assert.equal(looksLikeBwFilm(film), false);
  assert.equal(looksLikeBwFilm(overexposed), false);
  assert.equal(run(createBaseTracker('bw'), bwFilm, 10).type, 'base');
});

test('片基が見つからないという案内は一度だけ出し、その後も探し続ける', () => {
  const tracker = createBaseTracker('color');
  const wall = frame(() => [150, 150, 150]);
  assert.equal(run(tracker, wall, 60).hint, 'noBase');
  assert.equal(run(tracker, wall, 100), null);
  assert.deepEqual(run(tracker, film, 10).base, FILM_BASE);
});

// 固定と解除に応じて見え方が変わるカメラ。
function fakeCamera(settings) {
  const applied = [];
  const track = {
    getCapabilities: () => ({ exposureMode: ['continuous', 'manual'], whiteBalanceMode: ['continuous', 'manual'], iso: {} }),
    getSettings: () => ({ ...settings }),
    applyConstraints: async ({ advanced: [change] }) => { applied.push(change.exposureMode); Object.assign(settings, change); },
  };
  return { stream: { getVideoTracks: () => [track] }, applied, settings };
}
// 時計を待たずに進める。条件を満たさないまま続く場合は失敗させる。
function stepper(limit) {
  let steps = 0;
  return async (_, signal) => {
    await new Promise((resolve) => setImmediate(resolve));
    signal.throwIfAborted();
    if (++steps > limit) throw new Error(`${limit} フレーム以内に終わらない`);
  };
}
const autoSettings = () => ({ exposureMode: 'continuous', whiteBalanceMode: 'continuous', exposureTime: 100, colorTemperature: 5000, iso: 100 });

test('露出は片基が見つかってから固定し、使えなくなれば自動に戻す', async () => {
  const { stream, applied, settings } = fakeCamera(autoSettings());
  const controller = new AbortController();
  const log = [];
  let time = 0;
  let reads = 0;
  const readFrame = () => {
    reads++;
    if (reads <= 20) return film;
    // 固定した露出のまま、はるかに明るい光源へ移った。自動に戻れば正しく写る。
    return settings.exposureMode === 'manual' && !log.includes('search') ? overexposed : film;
  };
  await assert.rejects(trackFilmBase({
    stream,
    video: { paused: false, readyState: 4, get currentTime() { return ++time; } },
    filmType: 'color',
    signal: controller.signal,
    readFrame,
    wait: stepper(300),
    onBase: () => { log.push('base'); if (log.includes('search') && settings.exposureMode === 'manual') controller.abort(); },
    onLock: (locked) => log.push(locked ? 'locked' : 'unlocked'),
    onSearch: () => log.push('search'),
    onHint: (hint) => log.push(hint),
  }), { name: 'AbortError' });
  assert.deepEqual(applied, ['manual', 'continuous', 'manual']);
  assert.deepEqual(log, ['base', 'locked', 'base', 'unlocked', 'search', 'base', 'locked', 'base']);
});

test('静止中の画面では判定を進めない', async () => {
  let time = 0;
  let reads = 0;
  await assert.rejects(trackFilmBase({
    stream: null,
    video: { paused: true, readyState: 4, get currentTime() { return ++time; } },
    filmType: 'color',
    signal: new AbortController().signal,
    readFrame: () => { reads++; return film; },
    wait: stepper(30),
  }), /30 フレーム/);
  assert.equal(reads, 0);
});

test('利用者が手動に設定した露出は、固定を解除しても変えない', async () => {
  const { stream, applied, settings } = fakeCamera({ ...autoSettings(), exposureMode: 'manual' });
  assert.equal(await unlockCameraColor(stream), false);
  assert.equal(await lockCameraColor(stream), true);
  assert.equal(await unlockCameraColor(stream), true);
  assert.equal(settings.exposureMode, 'manual');
  assert.equal(settings.whiteBalanceMode, 'continuous');
  assert.equal(applied.length, 2);
});
