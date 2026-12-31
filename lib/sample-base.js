import { linearToSrgb, srgbToLinear } from "./color.js";

const SAMPLE_WIDTH = 256;
const PATCH_SIZE = 5;
const CLIP_LEVEL = 250;
// 光源とみなすのに必要な片基との明るさの差。
const LIGHT_MARGIN = 12;
// 片基が赤を吸収する量には限りがある(濃度0.6程度まで)。これより暗い候補は片基ではない。
const MAX_LIGHT_RATIO = 4;
// 片基と光源の境目には両方が混ざった領域があるため、3領域先まで見る。
const LIGHT_REACH = [1, 2, 3].flatMap((d) => [[d, 0], [-d, 0], [0, d], [0, -d]]);

let sharedCanvas;
let sharedCtx;

export function readSampleFrame(source) {
  if (typeof document === "undefined") return null;
  if (!sharedCanvas) {
    sharedCanvas = document.createElement("canvas");
    sharedCtx = sharedCanvas.getContext("2d", { willReadFrequently: true });
  }
  const width = source.videoWidth ?? source.width;
  const height = source.videoHeight ?? source.height;
  if (!sharedCtx || !width || !height) return null;
  const scale = Math.min(1, SAMPLE_WIDTH / width);
  sharedCanvas.width = Math.max(1, Math.round(width * scale));
  sharedCanvas.height = Math.max(1, Math.round(height * scale));
  sharedCtx.drawImage(source, 0, 0, sharedCanvas.width, sharedCanvas.height);
  return sharedCtx.getImageData(0, 0, sharedCanvas.width, sharedCanvas.height);
}

const median = (values) => values.sort((a, b) => a - b)[values.length >> 1];
const luminance = (p) => 0.2126 * p.r + 0.7152 * p.g + 0.0722 * p.b;
export const distance = (a, b) => Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));

function orange(r, g, b) {
  const saturation = (r - b) / Math.max(r, 1);
  return r > g * 1.04 && g > b * 1.04 && saturation >= 0.12 && saturation <= 0.75;
}

// 1フレームで数千回呼ばれるため、領域ごとの配列は作らずに使い回す。
let scratch = [];

function channelBuffers(size) {
  if (!scratch.length || scratch[0].length < size) {
    scratch = [0, 1, 2].map(() => new Uint8Array(size));
  }
  return scratch;
}

// 均一な領域のみ採用し、白い光源・暗部・傷・画像との境界を除外する。
export function inspectPatch({ data, width, height }, x, y, size, filmType = "color", { requireOrange = filmType === "color", manual = false } = {}) {
  const clipLevel = manual ? 254 : CLIP_LEVEL;
  const minLevel = manual ? 4 : 16;
  const left = Math.max(0, x);
  const top = Math.max(0, y);
  const right = Math.min(width, x + size);
  const bottom = Math.min(height, y + size);
  const total = Math.max(0, right - left) * Math.max(0, bottom - top);
  const [reds, greens, blues] = channelBuffers(total);
  let clipped = 0;
  let valid = 0;
  for (let py = top; py < bottom; py++) {
    let i = (py * width + left) * 4;
    for (let px = left; px < right; px++, i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      if (r >= clipLevel || g >= clipLevel || b >= clipLevel) { clipped++; continue; }
      if (r < minLevel || g < minLevel || b < minLevel || (requireOrange && !orange(r, g, b))) continue;
      reds[valid] = r; greens[valid] = g; blues[valid] = b;
      valid++;
    }
  }
  if (!total || clipped / total > 0.05) return { reason: "clipped" };
  if (valid < 9 || valid / total < 0.85) return { reason: "noBase" };
  const channels = [reds, greens, blues].map((v) => v.subarray(0, valid).sort());
  const [r, g, b] = channels.map((v) => v[valid >> 1]);
  const spread = Math.max(...channels.map((v) => v[Math.floor(valid * 0.9)] - v[Math.floor(valid * 0.1)]));
  if (spread > 12 && !manual) return { reason: "textured" };
  return { base: { r, g, b }, reason: null, warning: spread > 12 ? "textured" : null };
}

// 候補が片基だとしたとき、その下の裸の光源がとりうる色の範囲。
function lightRange(base, filmType) {
  const brightest = Math.min(1, srgbToLinear(base.r / 255) * MAX_LIGHT_RATIO);
  return {
    r: Math.min(CLIP_LEVEL, base.r + LIGHT_MARGIN),
    g: Math.min(CLIP_LEVEL, base.g + LIGHT_MARGIN),
    b: Math.min(CLIP_LEVEL, base.b + LIGHT_MARGIN),
    maxR: Math.ceil(linearToSrgb(brightest) * 255),
    // カラーの片基は青を強く吸収するので、光源のほうが必ず橙色が薄い。
    tint: filmType === "color" ? (1.2 * base.b) / base.r : 0,
  };
}

const isLight = (r, g, b, light) =>
  r >= light.r && g >= light.g && b >= light.b && r <= light.maxR && b > light.tint * r;

// 候補のすぐ隣に裸の光源があれば、机や壁ではなく光源の上の胶片と考えられる。
function touchesLight({ data, width, height }, cluster, base, filmType) {
  const light = lightRange(base, filmType);
  const columns = Math.floor(width / PATCH_SIZE);
  const rows = Math.floor(height / PATCH_SIZE);
  const known = new Int8Array(columns * rows); // 0: 未確認, 1: 光源, -1: 光源ではない

  const isLightPatch = (column, row) => {
    if (column < 0 || row < 0 || column >= columns || row >= rows) return false;
    const at = row * columns + column;
    if (!known[at]) {
      let count = 0;
      for (let y = row * PATCH_SIZE; y < (row + 1) * PATCH_SIZE; y++) {
        for (let x = column * PATCH_SIZE; x < (column + 1) * PATCH_SIZE; x++) {
          const i = (y * width + x) * 4;
          if (isLight(data[i], data[i + 1], data[i + 2], light)) count++;
        }
      }
      known[at] = count >= PATCH_SIZE * PATCH_SIZE * 0.6 ? 1 : -1;
    }
    return known[at] === 1;
  };

  let touching = 0;
  for (const { x, y } of cluster) {
    const column = x / PATCH_SIZE;
    const row = y / PATCH_SIZE;
    if (LIGHT_REACH.some(([dx, dy]) => isLightPatch(column + dx, row + dy)) && ++touching >= 3) return true;
  }
  return false;
}

// 全画面の明るさ順位ではなく、片基らしい小領域を先に検出する。
export function detectBase(frame, filmType = "color") {
  if (!frame || filmType === "positive") return { reason: "noBase" };
  const { width, height } = frame;
  const patches = [];
  for (let y = 0; y <= height - PATCH_SIZE; y += PATCH_SIZE) {
    for (let x = 0; x <= width - PATCH_SIZE; x += PATCH_SIZE) {
      const result = inspectPatch(frame, x, y, PATCH_SIZE, filmType);
      if (result.base) patches.push({ ...result.base, x, y });
    }
  }
  if (patches.length < 3) return { reason: "noBase" };
  patches.sort((a, b) => luminance(b) - luminance(a));
  // 一番明るい候補と色が一致する、十分な面積の集団が必要。
  const cluster = patches.filter((p) => distance(p, patches[0]) <= 12);
  if (cluster.length < 3) return { reason: "noBase" };
  const base = Object.fromEntries(["r", "g", "b"].map((c) => [c, median(cluster.map((p) => p[c]))]));
  // 点在する橙色の被写体を避け、横または縦に続く領域を要求する。
  const positions = new Set(cluster.map((p) => `${p.x},${p.y}`));
  const supported = cluster.filter((p) =>
    [[PATCH_SIZE, 0], [0, PATCH_SIZE]].some(([dx, dy]) =>
      positions.has(`${p.x - dx},${p.y - dy}`) && positions.has(`${p.x + dx},${p.y + dy}`)
    )
  );
  if (!supported.length) return { reason: "noBase" };
  const patch = supported.reduce((best, p) => distance(p, base) < distance(best, base) ? p : best);
  return {
    base,
    reason: null,
    lit: touchesLight(frame, cluster, base, filmType),
    region: { x: patch.x / width, y: patch.y / height, width: PATCH_SIZE / width, height: PATCH_SIZE / height },
  };
}

export function autoSampleBase(source, filmType = "color") {
  return detectBase(readSampleFrame(source), filmType).base ?? null;
}

export function manualSampleResult(source, normX, normY, filmType = "color") {
  // 原寸から切り出す。全体縮小による細い片縁と齒孔の混色を避ける。
  const width = source.videoWidth ?? source.width;
  const height = source.videoHeight ?? source.height;
  if (!width || !height || typeof document === "undefined") return { reason: "noBase" };
  const radius = Math.max(2, Math.round(width / SAMPLE_WIDTH * 2));
  const x = Math.max(0, Math.min(width - 1, Math.floor(normX * width)) - radius);
  const y = Math.max(0, Math.min(height - 1, Math.floor(normY * height)) - radius);
  const w = Math.min(radius * 2 + 1, width - x);
  const h = Math.min(radius * 2 + 1, height - y);
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return { reason: "noBase" };
  ctx.drawImage(source, x, y, w, h, 0, 0, w, h);
  // 手動選択では、AWBで橙色が弱くなった片基も選択できる。
  return inspectPatch(ctx.getImageData(0, 0, w, h), 0, 0, Math.max(w, h), filmType, { requireOrange: false, manual: true });
}

export function manualSampleBase(source, x, y, filmType = "color") {
  return manualSampleResult(source, x, y, filmType).base ?? null;
}

// 同じ色の候補を異なるフレームで確認してから固定する。
export function stableBase(results) {
  if (results.length < 3 || results.some((r) => !r?.base)) return null;
  const base = Object.fromEntries(["r", "g", "b"].map((c) => [c, median(results.map((r) => r.base[c]))]));
  if (results.some((r) => distance(r.base, base) > 4)) return null;
  return { base, region: results.at(-1).region, lit: results.filter((r) => r.lit).length >= 2 };
}

// 以下は画面全体の目安。4画素おきに見れば十分に安定する。
const PIXEL_STEP = 4 * 4;

// 平均色と、白飛び・黒つぶれの割合。
export function measureFrame({ data }) {
  const mean = [0, 0, 0];
  let clipped = 0;
  let dark = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += PIXEL_STEP) {
    const peak = Math.max(data[i], data[i + 1], data[i + 2]);
    if (peak >= CLIP_LEVEL) clipped++;
    else if (peak < 40) dark++;
    for (let c = 0; c < 3; c++) mean[c] += data[i + c];
    count++;
  }
  return { mean: mean.map((v) => v / count), clipped: clipped / count, dark: dark / count };
}

// 候補が片基なら存在しないはずの、候補より明るい画素の割合。光源に接した候補では、
// 裸の光源だけは明るくてよい。露出過多で白っぽくなった片縁は、光源より橙色が濃いので
// 光源には数えない。明るさのムラでは色の比は変わらない。
export function brighterShare({ data }, base, filmType, lit) {
  const light = lit ? lightRange(base, filmType) : null;
  const tints = new Uint32Array(64); // 光源らしい画素の b/r を 0.02 刻みで数える
  let brighter = 0;
  let lights = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += PIXEL_STEP) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    count++;
    if (light && isLight(r, g, b, light)) {
      tints[Math.min(63, Math.floor((50 * b) / r))]++;
      lights++;
    } else if (r > base.r + LIGHT_MARGIN || g > base.g + LIGHT_MARGIN || b > base.b + LIGHT_MARGIN) {
      brighter++;
    }
  }
  let whitest = 63;
  for (let seen = tints[63]; whitest > 0 && seen < lights * 0.1; seen += tints[whitest]) whitest--;
  for (let tint = 0; tint < whitest * 0.7; tint++) brighter += tints[tint];
  return brighter / count;
}

// 白い光源の上に無彩色の濃淡だけが見える画面。カラーネガなら橙色が混ざる。
export function looksLikeBwFilm({ data }) {
  let light = 0;
  let gray = 0;
  let coloured = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += PIXEL_STEP) {
    const high = Math.max(data[i], data[i + 1], data[i + 2]);
    const low = Math.min(data[i], data[i + 1], data[i + 2]);
    count++;
    if (low >= 200) light++;
    else if (high - low > 10 + high * 0.1) coloured++;
    else if (high >= 24 && high <= 190) gray++;
  }
  return light / count >= 0.03 && gray / count >= 0.1 && coloured / count <= 0.05;
}
