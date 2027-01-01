import { srgbToLinear } from "./color.js";
import {
  brighterShare,
  detectBase,
  distance,
  looksLikeBwFilm,
  measureFrame,
  stableBase,
} from "./sample-base.js";

// 片基を探し続け、見つけた後も正しいかどうかを確かめ続ける。カメラには触れず、
// 1フレームごとに「次に何をすべきか」だけを返す。時間はすべてフレーム数で数える。

const FAST_MS = 140;
const HINTED_MS = 280;
const HOLD_MS = 400;

const STEADY_FRAMES = 3; // 露出が落ち着き、画面が止まったとみなすまで
const UNLIT_FRAMES = 16; // 光源に接していない候補を採用するまで(2秒強)
const HINT_FRAMES = 45; // 「見つからない」と案内するまで
const BW_FRAMES = 10; // 「白黒フィルムでは」と案内するまで
const REFINE_FRAMES = 8; // 固定後の測り直しをあきらめるまで(通常は4〜6フレームで終わる)
const LOCK_UNLIT_FRAMES = 12; // 光源に接していない片基で露出を固定するまで
const LOST_FRAMES = 5; // 固定した露出が使えないと判断するまで(約2秒)
const SETTLE_FRAMES = 5; // 露出の固定を解いた後、自動露出が動き出すまで

const SAME_BASE = 12;
const MAX_STRAY_LIT = 0.06; // 片基より明るいのに光源ではない画素の許容割合
const MAX_STRAY_UNLIT = 0.03;

const linearRed = (base) => srgbToLinear(base.r / 255);

// 明るさだけが違うかどうか。自動露出が動いても、片基の色の比は変わらない。
function sameTint(a, b) {
  return ["g", "b"].every((c) => {
    const change =
      (srgbToLinear(a[c] / 255) / linearRed(a)) / (srgbToLinear(b[c] / 255) / linearRed(b));
    return change > 0.77 && change < 1.3;
  });
}

// 保持中の片基より候補を信じるべきか。胶片の上に片基より明るい部分はない。
function supersedes(candidate, held, exposureLocked) {
  if (candidate.lit !== held.lit) return candidate.lit;
  const gain = linearRed(candidate.base) / linearRed(held.base);
  if (gain < 1.3) return false;
  // 露出を固定できないカメラでは、同じ色のまま明るくなるのは自動露出の働き。
  return exposureLocked || gain >= 3 || !sameTint(candidate.base, held.base);
}

// held は探し直す間も画面に使い続けている片基。settle は露出の固定を解いた直後に指定する。
export function createBaseTracker(filmType, { held = null, settle = false } = {}) {
  let phase; // "search" | "refine" | "hold"
  let exposureLocked = false;
  let seenNow = false;
  let frames, skip, steady, unlit, unlitBase, bw, lost, seen, lockAsked, hint, mean, recent;

  function enter(next, skipFrames = 0) {
    phase = next;
    frames = steady = unlit = bw = lost = seen = 0;
    skip = skipFrames;
    lockAsked = false;
    hint = mean = unlitBase = null;
    recent = [];
  }
  enter("search", settle ? SETTLE_FRAMES : 0);

  function searchAgain(keep) {
    if (!keep) held = null;
    enter("search", exposureLocked ? SETTLE_FRAMES : 0);
    exposureLocked = false;
    return { type: "search", keep };
  }

  function accept({ base, region, lit }) {
    const replaced = phase !== "refine" && Boolean(held) && distance(held.base, base) > SAME_BASE;
    held = { base, lit };
    enter("hold");
    lockAsked = exposureLocked;
    return { type: "base", base, region, lit, replaced };
  }

  // 片基だとすれば、それより明るいのは裸の光源だけのはず。
  const plausible = (frame, { base, lit }) =>
    brighterShare(frame, base, filmType, lit) <= (lit ? MAX_STRAY_LIT : MAX_STRAY_UNLIT);

  function findSteadyBase(frame, result) {
    const { mean: current } = measureFrame(frame);
    steady = mean && current.every((v, c) => Math.abs(v - mean[c]) <= 2) ? steady + 1 : 0;
    mean = current;
    recent = [...recent, result].slice(-3);
    const found = steady >= STEADY_FRAMES ? stableBase(recent) : null;
    return found && plausible(frame, found) ? found : null;
  }

  function search(frame, result) {
    frames++;
    const found = findSteadyBase(frame, result);
    if (found?.lit) return accept(found);
    if (found) {
      // 机や壁を写しているだけかもしれないので、しばらく変わらないことを確かめる。
      unlit = unlitBase && distance(unlitBase, found.base) <= SAME_BASE ? unlit + 1 : 1;
      unlitBase = found.base;
      if (unlit >= UNLIT_FRAMES) return accept(found);
    } else if (!result.base) {
      unlit = 0;
    }
    bw = !result.base && filmType === "color" && looksLikeBwFilm(frame) ? bw + 1 : 0;
    if (bw >= BW_FRAMES && hint !== "bwFilm") return { type: "hint", hint: (hint = "bwFilm") };
    if (frames >= HINT_FRAMES && !hint && !held) return { type: "hint", hint: (hint = "noBase") };
    return null;
  }

  // 露出を固定すると画面の明るさが少し変わるので、固定後の値で片基を測り直す。
  function refine(frame, result) {
    frames++;
    const found = findSteadyBase(frame, result);
    if (found && (found.lit || !held.lit) && sameTint(found.base, held.base)) return accept(found);
    if (frames >= REFINE_FRAMES) {
      enter("hold");
      lockAsked = true;
    }
    return null;
  }

  function hold(frame, result) {
    seenNow = Boolean(result.base) && distance(result.base, held.base) <= SAME_BASE;
    if (seenNow) {
      held.lit ||= result.lit; // 後から光源が見えるようになった
      recent = [];
      lost = bw = 0;
      seen++;
      if (!lockAsked && (held.lit || seen >= LOCK_UNLIT_FRAMES)) {
        lockAsked = true;
        return { type: "lock" };
      }
      return null;
    }

    recent = result.base && supersedes(result, held, exposureLocked) ? [...recent, result].slice(-3) : [];
    const better = stableBase(recent);
    if (better) {
      // 固定した露出は誤った画面に合わせたものなので、解除して測り直す。
      if (exposureLocked) return searchAgain(false);
      if (plausible(frame, better)) return accept(better);
    }

    // 他の候補が残っていても、保持中の片基が見えず大半が白飛びしていれば数える。
    const { clipped, dark } = measureFrame(frame);
    lost = exposureLocked && (clipped >= 0.6 || dark >= 0.95) ? lost + 1 : 0;
    if (lost >= LOST_FRAMES) return searchAgain(true);
    bw = !result.base && filmType === "color" && looksLikeBwFilm(frame) ? bw + 1 : 0;
    return bw >= LOST_FRAMES ? searchAgain(false) : null;
  }

  const steps = { search, refine, hold };

  return {
    // 保持中の片基が直前のフレームに写っていたか。
    get inView() {
      return phase === "hold" && seenNow;
    },

    // 次のフレームまでの待ち時間。
    get interval() {
      if (phase !== "hold") return hint ? HINTED_MS : FAST_MS;
      return recent.length || (held.lit && !lockAsked) ? FAST_MS : HOLD_MS;
    },

    // "lock" を受けて固定を試みた結果を伝える。
    lockDone(locked) {
      exposureLocked = locked;
      if (locked) enter("refine");
    },

    push(frame) {
      if (skip > 0) {
        skip--;
        return null;
      }
      return steps[phase](frame, detectBase(frame, filmType));
    },
  };
}
