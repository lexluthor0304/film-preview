import { createBaseTracker } from "./base-tracker.js";
import { measureFrame, readSampleFrame } from "./sample-base.js";

export function delay(ms, signal) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const abort = () => { clearTimeout(timer); reject(new DOMException("Aborted", "AbortError")); };
    const timer = setTimeout(() => { signal?.removeEventListener("abort", abort); resolve(); }, ms);
    signal?.addEventListener("abort", abort, { once: true });
  });
}

export async function waitForStableVideo(video, signal) {
  let previous;
  let lastTime = video.currentTime;
  let stable = 0;
  for (let i = 0; i < 20; i++) {
    await delay(120, signal);
    if (video.currentTime === lastTime || video.readyState < 2) continue;
    lastTime = video.currentTime;
    const frame = readSampleFrame(video);
    if (!frame) continue;
    const { mean: current } = measureFrame(frame);
    stable = previous && current.every((v, c) => Math.abs(v - previous[c]) <= 2) ? stable + 1 : 0;
    previous = current;
    if (stable >= 3) return true;
  }
  return false;
}

// 固定する前に自動だった項目。利用者が手動に設定していた項目は、解除するときも触らない。
const automaticBefore = new WeakMap();

export async function lockCameraColor(stream) {
  const track = stream?.getVideoTracks()[0];
  if (!track?.getCapabilities) return false;
  try {
    const caps = track.getCapabilities();
    const settings = track.getSettings();
    const lock = {};
    // 値が取得できない場合、色温度の中間値を推測して設定しない。
    if (caps.whiteBalanceMode?.includes("manual") && Number.isFinite(settings.colorTemperature)) {
      lock.whiteBalanceMode = "manual";
      lock.colorTemperature = settings.colorTemperature;
    }
    if (caps.exposureMode?.includes("manual") && settings.exposureTime > 0) {
      lock.exposureMode = "manual";
      lock.exposureTime = settings.exposureTime;
      if (caps.iso && Number.isFinite(settings.iso)) lock.iso = settings.iso;
    }
    if (Object.keys(lock).length) {
      if (!automaticBefore.has(track)) {
        automaticBefore.set(track, ["exposureMode", "whiteBalanceMode"].filter(
          (mode) => lock[mode] && settings[mode] !== "manual" && caps[mode].includes("continuous")
        ));
      }
      await track.applyConstraints({ advanced: [lock] });
    }
    const actual = track.getSettings();
    return actual.whiteBalanceMode === "manual" && actual.exposureMode === "manual";
  } catch {
    return false;
  }
}

const exposureLocked = (stream) =>
  stream?.getVideoTracks()[0]?.getSettings?.().exposureMode === "manual";

// 固定した露出と色を自動に戻す。戻さずに固定し直すと、誤った画面で決めた値が残り続ける。
export async function unlockCameraColor(stream) {
  const track = stream?.getVideoTracks()[0];
  const modes = automaticBefore.get(track);
  automaticBefore.delete(track);
  if (!modes?.length) return false;
  try {
    const auto = Object.fromEntries(modes.map((mode) => [mode, "continuous"]));
    await track.applyConstraints({ advanced: [auto] });
    return true;
  } catch {
    return false;
  }
}

// 手動校正の前に、露出を今の画面に合わせ直してから固定する。
export async function prepareManualSample(stream, video, signal) {
  // 自動に戻した直後は、露出が動き出す前の画面を「安定」と見誤りやすい。
  if (await unlockCameraColor(stream)) await delay(600, signal);
  if (!(await waitForStableVideo(video, signal))) return { ready: false, locked: false };
  const locked = await lockCameraColor(stream);
  signal.throwIfAborted();
  return { ready: await waitForStableVideo(video, signal), locked };
}

// カメラが動いている間、裏側で片基を探して確かめ続ける。signal で中断するまで終わらない。
export async function trackFilmBase({
  stream, video, filmType, held, signal, onBase, onSearch, onHint, onLock, onView,
  readFrame = readSampleFrame, wait = delay,
}) {
  const settle = await unlockCameraColor(stream);
  signal.throwIfAborted();
  if (settle) onLock(false);
  const tracker = createBaseTracker(filmType, { held, settle });
  let lastTime = video.currentTime;
  for (;;) {
    await wait(tracker.interval, signal);
    // 静止中の画面や、まだ更新されていないフレームは数えない。
    if (video.paused || video.currentTime === lastTime || video.readyState < 2) continue;
    lastTime = video.currentTime;
    const frame = readFrame(video);
    const event = frame && tracker.push(frame);
    onView?.(tracker.inView);
    if (!event) continue;
    if (event.type === "lock") {
      const locked = await lockCameraColor(stream);
      signal.throwIfAborted();
      tracker.lockDone(exposureLocked(stream));
      onLock(locked);
    } else if (event.type === "search") {
      await unlockCameraColor(stream);
      signal.throwIfAborted();
      onLock(false);
      onSearch(event);
    } else if (event.type === "hint") {
      onHint(event.hint);
    } else {
      onBase(event);
    }
  }
}
