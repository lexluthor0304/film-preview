// Geometry for looking at a photo up close. Lengths are CSS pixels, a scale is
// CSS pixels per pixel of the photo. The photo sits in a scrolling stage and is
// centered along any side where it is shorter than the stage.
import { clampValue } from "./view-transform.js";

// `close` is where sharpness shows: one pixel of the photo on one pixel of the
// screen. A small photo fills the screen at almost that scale already, so it
// comes at least twice as close.
export function zoomLevels(stage, photo, dpr) {
  const fit = Math.min(stage.width / photo.width, stage.height / photo.height);
  const close = Math.max(1 / dpr, fit * 2);
  return { fit, close, max: Math.max(4 / dpr, close) };
}

const margin = (stage, length) => Math.max(0, (stage - length) / 2);

// Which part of the photo, from 0 to 1, lies `at` pixels into the stage.
export function partAt(at, stage, length, scroll) {
  return clampValue((at + scroll - margin(stage, length)) / length, 0, 1);
}

// How far to scroll to bring that part `at` pixels into the stage.
export function scrollFor(part, at, stage, length) {
  return part * length + margin(stage, length) - at;
}
