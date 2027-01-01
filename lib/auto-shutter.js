// Presses the shutter by itself while a roll of film is moved past the camera:
// once a picture has been held still, and not again until a clearly different one
// has come into view. It only compares small grayscale samples of the picture, so
// it can be tried out on simulated rolls.

export const SAMPLE = { width: 48, height: 32 };
export const SAMPLE_MS = 120;

const FINE = 4;
let canvas;

// Reads the given part of the video, in fractions of its size. Film grain would
// look like movement, so each sample pixel is the sum of 4 x 4 finer ones.
export function readSample(video, { x, y, w, h }) {
  const width = SAMPLE.width * FINE;
  const height = SAMPLE.height * FINE;
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const { videoWidth, videoHeight } = video;
  ctx.drawImage(
    video,
    x * videoWidth,
    y * videoHeight,
    w * videoWidth,
    h * videoHeight,
    0,
    0,
    width,
    height
  );
  const { data } = ctx.getImageData(0, 0, width, height);
  const gray = new Float32Array(SAMPLE.width * SAMPLE.height);
  for (let row = 0; row < height; row++) {
    const line = Math.floor(row / FINE) * SAMPLE.width;
    for (let column = 0; column < width; column++) {
      const i = (row * width + column) * 4;
      gray[line + Math.floor(column / FINE)] +=
        0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    }
  }
  return gray;
}

const HOLD_MS = 900; // long enough not to mistake a short stop for the right place
const DOUBT_MS = 2500; // added when this may not be film, or not lined up
const SHOW_HOLD_MS = 250; // shorter stops aren't worth announcing
const LAG_MS = 300; // movement is measured over this time
const STILL = 1.5; // in sample pixels, about 3% of the picture; hands always move a little
const CALM = 0.35; // between two samples; the best moment within a hold
const WAIT_FOR_CALM_MS = 800;
const SAME_PICTURE = 0.6; // correlation
const MIN_DETAIL = 0.013; // bare light and unexposed frames have less
const SETTLED = 1.05; // the exposure may still change by this much
const MAX_GAP_MS = 1000; // after a pause, start counting again

function middleOf(gray, share) {
  const width = Math.round(SAMPLE.width * share);
  const height = Math.round(SAMPLE.height * share);
  const left = (SAMPLE.width - width) >> 1;
  const top = (SAMPLE.height - height) >> 1;
  const middle = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const start = (top + y) * SAMPLE.width + left;
    middle.set(gray.subarray(start, start + width), y * width);
  }
  return { gray: middle, width, height };
}

// Takes brightness and contrast out of a sample, so that the product of two
// pictures is their correlation. `detail` is how much a picture differs from
// itself when it is moved by one pixel. Null if there is nothing to see.
// Only the middle counts: a frame may not fill the guide, and the film's edges and
// the light around it look the same from one frame to the next.
function pictureOf(sample) {
  const { gray, width, height } = middleOf(sample, 0.6);
  let mean = 0;
  for (const value of gray) mean += value / gray.length;
  let power = 0;
  for (const value of gray) power += (value - mean) ** 2;
  let steps = 0;
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = y * width + x;
      steps += ((gray[i + 1] - gray[i]) ** 2 + (gray[i + width] - gray[i]) ** 2) / 2;
    }
  }
  if (Math.sqrt(steps / gray.length) < MIN_DETAIL * mean) return null;
  const scale = Math.sqrt(power);
  return { mean, detail: steps / power, shape: Float32Array.from(gray, (v) => (v - mean) / scale) };
}

function likeness(a, b) {
  let sum = 0;
  for (let i = 0; i < a.shape.length; i++) sum += a.shape[i] * b.shape[i];
  return sum;
}

// How far the picture has moved, in sample pixels. Judged by its own detail, a
// lawn and a cloudy sky give the same answer.
function movement(a, b) {
  return Math.sqrt((2 * Math.max(0, 1 - likeness(a, b))) / Math.min(a.detail, b.detail));
}

const average = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

// Whether the clear line between two frames runs through the picture, because it
// isn't lined up. On a negative nothing is as bright as that line. It is narrow
// and reaches from one side to the other, across or down.
function showsFrameLine(sample) {
  // Around a frame that doesn't fill the guide there is brighter, bare light.
  return [1, 0.7].some((share) => hasClearLine(middleOf(sample, share)));
}

function hasClearLine({ gray, width, height }) {
  const brightest = Float32Array.from(gray).sort()[Math.floor(gray.length * 0.98)];
  const lineAmong = (rows) => {
    const clear = rows.map((row) => Math.min(...row) > brightest * 0.86);
    const light = rows.map(average);
    // At the very edge it belongs there, on either side of a frame in its place.
    const edge = Math.round(rows.length * 0.1);
    for (let from = edge; from < rows.length - edge; from++) {
      if (!clear[from] || clear[from - 1]) continue;
      let to = from;
      while (clear[to]) to++;
      const line = Math.max(...light.slice(from, to));
      // The rows right beside it are half line, half picture.
      const before = light.slice(Math.max(0, from - 4), from - 1);
      const after = light.slice(to + 1, to + 4);
      const picture = (side) => side.length > 0 && average(side) < line * 0.95;
      const narrow = to - from <= 6 && to <= rows.length - edge;
      if (narrow && picture(before) && picture(after)) return true;
      from = to;
    }
    return false;
  };
  const across = Array.from({ length: height }, (_, y) => gray.slice(y * width, (y + 1) * width));
  const down = Array.from({ length: width }, (_, x) => across.map((row) => row[x]));
  return lineAmong(down) || lineAmong(across);
}

const sameLight = (a, b) => a.mean < b.mean * SETTLED && b.mean < a.mean * SETTLED;

export function createAutoShutter() {
  let taken = null; // the picture that was captured last
  let takeNext = false;
  let recent = []; // the pictures of the last LAG_MS
  let stillSince = null;

  return {
    // A photo was taken by hand: don't take the same picture again.
    skip() {
      takeNext = true;
    },

    // "aim": nothing to capture yet, "hold": keep still, "shoot": now,
    // "next": captured, waiting for the film to be moved on.
    push(gray, now, { doubtful = false } = {}) {
      const picture = pictureOf(gray);
      if (picture && (takeNext || (taken && likeness(picture, taken) > SAME_PICTURE))) {
        if (takeNext) taken = picture;
        takeNext = false;
        recent = [];
        stillSince = null;
        return "next";
      }
      taken = null;

      const previous = recent.at(-1);
      if (previous && now - previous.now > MAX_GAP_MS) recent = [];
      recent = picture ? [...recent, { ...picture, now }] : [];
      while (recent.length > 2 && now - recent[1].now >= LAG_MS) recent.shift();
      const [earlier] = recent;
      if (recent.length < 2 || movement(picture, earlier) > STILL || !sameLight(picture, earlier)) {
        stillSince = null;
        return "aim";
      }
      stillSince ??= earlier.now;
      const held = now - stillSince;
      const unsure = doubtful || showsFrameLine(gray);
      const enough = HOLD_MS + (unsure ? DOUBT_MS : 0);
      if (held < SHOW_HOLD_MS || (unsure && held < enough)) return "aim";
      if (held < enough) return "hold";
      if (held < enough + WAIT_FOR_CALM_MS && movement(picture, previous) > CALM) return "hold";
      taken = picture;
      return "shoot";
    },
  };
}
