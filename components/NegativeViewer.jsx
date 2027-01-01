"use client";

import { useEffect, useRef, useState } from "react";
import {
  createWebGLPipeline,
  correctionFromSample,
  DEFAULT_GAMMA,
} from "@/lib/webgl-pipeline";
import { manualSampleResult } from "@/lib/sample-base";
import {
  prepareManualSample,
  trackFilmBase,
  unlockCameraColor,
} from "@/lib/camera-calibration";
import { SAMPLE_MS, createAutoShutter, readSample } from "@/lib/auto-shutter";
import { cameraErrorKind, isInAppBrowser } from "@/lib/camera-errors";
import { srgbToLinear, linearToSrgb } from "@/lib/color";
import {
  clampValue,
  clampPan,
  contentRect,
  clientToContentNorm,
  displayRectToSource,
  displayToSource,
  panDeltaToSource,
  fitRect,
  previewCrop,
} from "@/lib/view-transform";
import LightPageLink from "@/components/LightPageLink";
import AdjustSlider from "@/components/AdjustSlider";
import PhotoViewer from "@/components/PhotoViewer";
import ShotImage from "@/components/ShotImage";
import { defaultLocale, getDictionary } from "@/lib/i18n";
import { siteConfig } from "@/lib/site-config";
import { trackEvent } from "@/lib/analytics";
import { keepScreenAwake } from "@/lib/wake-lock";
import { makeContactSheet } from "@/lib/contact-sheet";
import { watchPictures } from "@/lib/new-pictures";
import {
  deleteShots,
  loadShots,
  mergeShots,
  restoreShots,
  saveShots,
  shotFileName,
} from "@/lib/shot-store";

const GAMMA_MIN = 1.0;
const GAMMA_MAX = 2.4;
const GAMMA_STEP = 0.05;
const EV_MIN = -2;
const EV_MAX = 2;
const EV_STEP = 0.1;
const MAX_ZOOM = 8;
const TAP_SLOP_PX = 8;
const FLASH_MS = 320;
const THUMB_HEIGHT = 216; // 72 CSS px on a 3x screen
// Arguments for toBlob(). A photo is about 5 times smaller as JPEG.
const PHOTO_FORMATS = { jpeg: ["image/jpeg", 0.95], png: ["image/png"] };
const UNDO_MS = 8000;
const CONTEXT_RETRY_MS = 5000;
const SETTINGS_KEY = "negative-viewer-settings-v1";

const FILM_TYPES = ["color", "bw", "positive"];
const FILM_TYPE_INDEX = { color: 0, bw: 1, positive: 2 };
// Aspect ratios for the frame guide, keyed by select value.
const GUIDE_ASPECTS = { "3:2": 3 / 2, "1:1": 1, "4:3": 4 / 3, "5:4": 5 / 4 };
const GUIDE_FRACTION = 0.9;

function buildLuts(correction, ev = 0, filmType = "color") {
  const luts = [new Uint8Array(256), new Uint8Array(256), new Uint8Array(256)];
  const gain = Math.pow(2, ev);
  const bases = correction
    ? [correction.base.r, correction.base.g, correction.base.b]
    : null;
  const black = correction
    ? Math.pow(correction.white, correction.gamma)
    : 0;
  for (let c = 0; c < 3; c += 1) {
    for (let v = 0; v < 256; v += 1) {
      let pos;
      if (filmType === "positive") {
        pos = srgbToLinear(v / 255);
      } else if (!correction) {
        pos = srgbToLinear((255 - v) / 255);
      } else {
        const lin = srgbToLinear(v / 255);
        const t = Math.min(Math.max(lin / bases[c], 1e-4), 1);
        const raw = Math.pow(correction.white / t, correction.gamma);
        pos = (raw - black) / (1 - black);
      }
      pos = Math.min(Math.max(pos * gain, 0), 1);
      luts[c][v] = Math.round(linearToSrgb(pos) * 255);
    }
  }
  return luts;
}

function applyCpuColor(imageData, luts, filmType) {
  const [lr, lg, lb] = luts;
  const d = imageData.data;
  const bw = filmType === "bw";
  for (let i = 0; i < d.length; i += 4) {
    let r = lr[d[i]];
    let g = lg[d[i + 1]];
    let b = lb[d[i + 2]];
    if (bw) {
      const y = Math.round(0.2126 * r + 0.7152 * g + 0.0722 * b);
      r = y;
      g = y;
      b = y;
    }
    d[i] = r;
    d[i + 1] = g;
    d[i + 2] = b;
  }
  return imageData;
}

export default function NegativeViewer({ labels, locale = defaultLocale }) {
  const t = labels || getDictionary("en").viewer;
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const viewerRef = useRef(null);
  const viewportRef = useRef(null);
  const animationFrameRef = useRef(0);
  const pipelineRef = useRef(null);
  const samplingRef = useRef(false);
  const calibrationRef = useRef(null);
  const calibrationFrameRef = useRef(null);
  const loupeRef = useRef(null);
  const panelRef = useRef(null);
  const nativeFullscreenRef = useRef(false);
  const wantFullscreenRef = useRef(false);
  const baseRef = useRef(null); // sampled base color, 0-255 per channel
  const heldRef = useRef(null); // the base automatic calibration last settled on
  const autoCalibrateRef = useRef(false);
  const gammaRef = useRef(DEFAULT_GAMMA);
  const evRef = useRef(0);
  const filmTypeRef = useRef("color");
  const guideRef = useRef("off");
  const formatRef = useRef("jpeg");
  const sampleSourceRef = useRef("none");
  const lutRef = useRef(null);
  const hasNewPictureRef = useRef(null);
  const redrawRef = useRef(true); // colors or view have changed
  const contextLostAtRef = useRef(-Infinity);
  const streamRef = useRef(null);
  const imageCaptureRef = useRef(null);
  const letScreenSleepRef = useRef(null);
  const frozenRef = useRef(false);
  const isCameraOnRef = useRef(false);
  const viewRef = useRef({ zoom: 1, pan: { x: 0, y: 0 }, rotate: 0, mirror: false });
  const pointerStateRef = useRef({ pointers: new Map(), lastDist: 0, moved: false, downX: 0, downY: 0 });
  const captureCanvasRef = useRef(null);
  const capturePipelineRef = useRef(null);
  const shotsRef = useRef([]);
  const shotSeqRef = useRef(0);
  const coveredRef = useRef(false); // a large photo hides the live picture
  const capturingRef = useRef(false);
  const shutterRef = useRef(null); // while photos are captured automatically
  const autoReadyRef = useRef(false);
  const filmInViewRef = useRef(null); // whether the film's edge shows; null if nobody looks

  const [surface, setSurface] = useState({ id: 0, webgl: true }); // the canvas in use
  const [calibrating, setCalibrating] = useState(false); // getting ready to sample by hand
  const [searching, setSearching] = useState(false); // looking for the base in the background
  const [bwHint, setBwHint] = useState(false);
  const [calibrationMessage, setCalibrationMessage] = useState("");
  const [cameraLocked, setCameraLocked] = useState(false);
  const [samplePoint, setSamplePoint] = useState(null);
  const [pendingSample, setPendingSample] = useState(null);
  const [sampleWarning, setSampleWarning] = useState(null);
  const [autoRegion, setAutoRegion] = useState(null);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const [starting, setStarting] = useState(false);
  const [problem, setProblem] = useState(null); // why the camera did not start
  const [linkCopied, setLinkCopied] = useState(false);
  const [insecureContext, setInsecureContext] = useState(false);
  const [isCorrected, setIsCorrected] = useState(false);
  const [gamma, setGamma] = useState(DEFAULT_GAMMA);
  const [ev, setEv] = useState(0);
  const [filmType, setFilmType] = useState("color");
  const [guide, setGuide] = useState("off");
  const [guideStyle, setGuideStyle] = useState(null);
  const [format, setFormat] = useState("jpeg");
  const [sampleSource, setSampleSource] = useState("none"); // "none" | "auto" | "manual"
  const [armSample, setArmSample] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const [zoomUi, setZoomUi] = useState(1);
  const [mirror, setMirror] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [shots, setShots] = useState([]);
  const [photoId, setPhotoId] = useState(null); // the shot on show in the large preview
  const [sheet, setSheet] = useState(null); // the contact sheet, while it is on show
  const [makingSheet, setMakingSheet] = useState(false);
  const [removedShots, setRemovedShots] = useState([]); // can still be brought back
  const [shotsVolatile, setShotsVolatile] = useState(false); // storage failed
  const [flash, setFlash] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [autoCapture, setAutoCapture] = useState(false);
  const [autoPhase, setAutoPhase] = useState("aim"); // "aim" | "hold" | "next"
  const [canShareFiles, setCanShareFiles] = useState(false);

  useEffect(() => {
    if (!autoRegion) return;
    const timer = setTimeout(() => setAutoRegion(null), 3500);
    return () => clearTimeout(timer);
  }, [autoRegion]);

  useEffect(() => {
    isCameraOnRef.current = isCameraOn;
  }, [isCameraOn]);

  useEffect(() => {
    shotsRef.current = shots;
  }, [shots]);

  // Bring back the frames captured earlier in this browser.
  useEffect(() => {
    let cancelled = false;
    loadShots()
      .then((stored) => {
        if (!cancelled) setShots((prev) => mergeShots(stored, prev));
      })
      .catch(() => setShotsVolatile(true));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!removedShots.length) return;
    const timer = setTimeout(() => setRemovedShots([]), UNDO_MS);
    return () => clearTimeout(timer);
  }, [removedShots]);

  useEffect(() => {
    if (!isFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape" && !coveredRef.current) setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [isFullscreen]);

  useEffect(() => {
    const onFullscreenChange = () => {
      if (nativeFullscreenRef.current && !document.fullscreenElement) {
        nativeFullscreenRef.current = false;
        setIsFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, []);

  useEffect(() => {
    hasNewPictureRef.current = watchPictures(videoRef.current);
  }, []);

  // Browsers take WebGL away when memory runs short or the graphics driver
  // restarts. That canvas stays black from then on, so go on with a new one.
  useEffect(() => {
    const canvas = canvasRef.current;
    const replace = (webgl) => setSurface(({ id }) => ({ id: id + 1, webgl }));
    const onLost = () => {
      // Lost again within seconds: do without it.
      const now = performance.now();
      replace(now - contextLostAtRef.current > CONTEXT_RETRY_MS);
      contextLostAtRef.current = now;
    };
    let pipeline = null;
    try {
      pipeline = surface.webgl ? createWebGLPipeline(canvas) : null;
    } catch (err) {
      console.error("WebGL failed:", err);
      replace(false);
      return;
    }
    pipelineRef.current = pipeline;
    canvas.addEventListener("webglcontextlost", onLost);
    pointerStateRef.current.pointers.clear(); // they were on the old canvas
    pushColorState();
    pushView();
    recomputeGuideSoon();
    return () => {
      canvas.removeEventListener("webglcontextlost", onLost);
      pipeline?.dispose();
      pipelineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surface]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const host = window.location.hostname;
    const isLocalHost =
      host === "localhost" || host === "127.0.0.1" || host === "::1";
    if (!window.isSecureContext && !isLocalHost) {
      setInsecureContext(true);
    }
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (
          typeof saved.gamma === "number" &&
          saved.gamma >= GAMMA_MIN &&
          saved.gamma <= GAMMA_MAX
        ) {
          gammaRef.current = saved.gamma;
          setGamma(saved.gamma);
        }
        if (typeof saved.ev === "number" && saved.ev >= EV_MIN && saved.ev <= EV_MAX) {
          evRef.current = saved.ev;
          setEv(saved.ev);
        }
        if (FILM_TYPES.includes(saved.filmType)) {
          filmTypeRef.current = saved.filmType;
          setFilmType(saved.filmType);
        }
        if (saved.guide === "off" || GUIDE_ASPECTS[saved.guide]) {
          guideRef.current = saved.guide;
          setGuide(saved.guide);
        }
        if (PHOTO_FORMATS[saved.format]) {
          formatRef.current = saved.format;
          setFormat(saved.format);
        }
      }
    } catch {
      // Ignore malformed settings.
    }
    pushColorState();
    try {
      const probe = new File([new Uint8Array([0])], "probe.jpg", {
        type: "image/jpeg",
      });
      setCanShareFiles(Boolean(navigator.canShare?.({ files: [probe] })));
    } catch {
      setCanShareFiles(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const persistSettings = () => {
    try {
      window.localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify({
          gamma: gammaRef.current,
          ev: evRef.current,
          filmType: filmTypeRef.current,
          guide: guideRef.current,
          format: formatRef.current,
        })
      );
    } catch {
      // Storage may be unavailable (private mode); settings just won't stick.
    }
  };

  const shouldAutoFullscreen = () => {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(max-width: 900px), (pointer: coarse)").matches;
  };

  const enterFullscreenPreview = () => {
    setIsFullscreen(true);
    setHudHidden(false);
    wantFullscreenRef.current = true;
    const el = viewerRef.current;
    if (!el || document.fullscreenElement || !el.requestFullscreen) return;
    el
      .requestFullscreen({ navigationUI: "hide" })
      .then(() => {
        // The camera can be refused before the browser gets here; without this
        // the page would stay in native fullscreen with no way out in sight.
        if (!wantFullscreenRef.current) {
          document.exitFullscreen?.().catch(() => {});
          return;
        }
        nativeFullscreenRef.current = true;
      })
      .catch(() => {
        nativeFullscreenRef.current = false;
      });
  };

  const exitFullscreenPreview = () => {
    setIsFullscreen(false);
    setHudHidden(false);
    wantFullscreenRef.current = false;
    nativeFullscreenRef.current = false;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const currentCorrection = () =>
    baseRef.current
      ? correctionFromSample(baseRef.current, { gamma: gammaRef.current })
      : null;

  const pushColorState = () => {
    redrawRef.current = true;
    const correction = currentCorrection();
    if (samplingRef.current) {
      pipelineRef.current?.setCorrection(null);
      pipelineRef.current?.setAdjust({ filmType: 2, ev: 0 });
      return;
    }
    pipelineRef.current?.setCorrection(correction);
    pipelineRef.current?.setAdjust({
      ev: evRef.current,
      filmType: FILM_TYPE_INDEX[filmTypeRef.current] ?? 0,
    });
    lutRef.current = pipelineRef.current
      ? null
      : buildLuts(correction, evRef.current, filmTypeRef.current);
    setIsCorrected(Boolean(correction));
  };

  const pushView = () => {
    redrawRef.current = true;
    setAutoRegion(null);
    pipelineRef.current?.setView(viewRef.current);
    setZoomUi(viewRef.current.zoom);
  };

  const applyBase = (base, source, result = "applied") => {
    if (!base) return;
    if (result) trackEvent("film_base_calibrate", { method: source, calibration_result: result });
    setCalibrationMessage("");
    baseRef.current = base;
    sampleSourceRef.current = source;
    setSampleSource(source);
    pushColorState();
  };

  const dropBase = () => {
    baseRef.current = null;
    heldRef.current = null;
    sampleSourceRef.current = "none";
    setSampleSource("none");
    pushColorState();
  };

  const resetCorrection = () => {
    calibrationRef.current?.abort();
    autoCalibrateRef.current = false;
    setCalibrating(false);
    setSearching(false);
    setBwHint(false);
    setAutoRegion(null);
    setCalibrationMessage("");
    dropBase();
  };

  const changeGamma = (value) => {
    gammaRef.current = value;
    setGamma(value);
    pushColorState();
    persistSettings();
  };

  const changeEv = (value) => {
    evRef.current = value;
    setEv(value);
    pushColorState();
    persistSettings();
  };

  const changeFilmType = (value) => {
    if (!FILM_TYPES.includes(value)) return;
    trackEvent("film_type_select", { film_type: value });
    filmTypeRef.current = value;
    setFilmType(value);
    leaveSampling();
    resetCorrection();
    startTracking();
    persistSettings();
  };

  const recomputeGuide = () => {
    const canvas = canvasRef.current;
    const viewport = viewportRef.current;
    const aspect = GUIDE_ASPECTS[guideRef.current];
    if (!canvas || !viewport || !aspect || !isCameraOnRef.current) {
      setGuideStyle(null);
      return;
    }
    const content = contentRect(canvas);
    if (!content.width || !content.height) {
      setGuideStyle(null);
      return;
    }
    const rect = fitRect(content.width, content.height, aspect, GUIDE_FRACTION);
    const viewportRect = viewport.getBoundingClientRect();
    setGuideStyle({
      left: `${content.left - viewportRect.left + rect.x}px`,
      top: `${content.top - viewportRect.top + rect.y}px`,
      width: `${rect.w}px`,
      height: `${rect.h}px`,
    });
  };

  // Wait two frames so the render loop has resized the canvas first.
  const recomputeGuideSoon = () => {
    requestAnimationFrame(() => requestAnimationFrame(recomputeGuide));
  };

  const changeGuide = (value) => {
    if (value !== "off" && !GUIDE_ASPECTS[value]) return;
    guideRef.current = value;
    setGuide(value);
    recomputeGuideSoon();
    persistSettings();
  };

  const changeFormat = (value) => {
    formatRef.current = value;
    setFormat(value);
    persistSettings();
  };

  const changeZoom = (value) => {
    const view = viewRef.current;
    view.zoom = clampValue(value, 1, MAX_ZOOM);
    view.pan = clampPan(view.pan, view.zoom);
    pushView();
  };

  const applyPanDelta = (dxPx, dyPx) => {
    const canvas = canvasRef.current;
    const view = viewRef.current;
    if (!canvas || view.zoom <= 1) return;
    const content = contentRect(canvas);
    if (!content.width || !content.height) return;
    const delta = panDeltaToSource(
      dxPx / content.width,
      dyPx / content.height,
      view
    );
    view.pan = clampPan(
      {
        x: view.pan.x - delta.u / view.zoom,
        y: view.pan.y - delta.v / view.zoom,
      },
      view.zoom
    );
    pushView();
  };

  const rotateView = () => {
    const view = viewRef.current;
    view.rotate = (view.rotate + 1) % 4;
    view.pan = { x: 0, y: 0 };
    pushView();
    recomputeGuideSoon();
  };

  const toggleMirror = () => {
    const view = viewRef.current;
    view.mirror = !view.mirror;
    setMirror(view.mirror);
    pushView();
  };

  const renderCpuFrame = (source) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const sw = source.videoWidth ?? source.width;
    const sh = source.videoHeight ?? source.height;
    if (!sw || !sh) return;
    const view = viewRef.current;
    const rotated = view.rotate % 2 === 1;
    const cw = rotated ? sh : sw;
    const ch = rotated ? sw : sh;
    if (canvas.width !== cw) canvas.width = cw;
    if (canvas.height !== ch) canvas.height = ch;
    const srcW = sw / view.zoom;
    const srcH = sh / view.zoom;
    const sx = (0.5 + view.pan.x) * sw - srcW / 2;
    const sy = (0.5 + view.pan.y) * sh - srcH / 2;
    ctx.save();
    ctx.translate(cw / 2, ch / 2);
    ctx.rotate((view.rotate * Math.PI) / 2);
    if (view.mirror) ctx.scale(-1, 1);
    ctx.drawImage(source, sx, sy, srcW, srcH, -sw / 2, -sh / 2, sw, sh);
    ctx.restore();
    if (samplingRef.current) return;
    if (!lutRef.current) {
      lutRef.current = buildLuts(
        currentCorrection(),
        evRef.current,
        filmTypeRef.current
      );
    }
    const imageData = ctx.getImageData(0, 0, cw, ch);
    ctx.putImageData(
      applyCpuColor(imageData, lutRef.current, filmTypeRef.current),
      0,
      0
    );
  };

  const drawPicture = () => {
    redrawRef.current = false;
    const source = calibrationFrameRef.current || videoRef.current;
    if (pipelineRef.current) {
      pipelineRef.current.renderFrame(source);
    } else {
      renderCpuFrame(source);
    }
  };

  const processVideo = () => {
    // The picture to sample from stands still, whatever the camera delivers.
    const isNew = hasNewPictureRef.current() && !calibrationFrameRef.current;
    if (isNew || redrawRef.current) drawPicture();
    animationFrameRef.current = requestAnimationFrame(processVideo);
  };

  const pauseDrawing = () => {
    cancelAnimationFrame(animationFrameRef.current);
    animationFrameRef.current = 0;
  };

  const resumePreview = () => {
    if (!isCameraOnRef.current || document.hidden || coveredRef.current) return;
    if (!frozenRef.current) videoRef.current?.play().catch(() => {});
    if (!animationFrameRef.current) processVideo();
  };

  const releaseCameraColor = () => {
    unlockCameraColor(streamRef.current);
    setCameraLocked(false);
  };

  // Looks for the film base in the background for as long as the camera runs,
  // and keeps checking it: people start the camera first and aim afterwards, so
  // the first thing in view is often a table. `held` stays on screen meanwhile.
  const startTracking = (held = null) => {
    calibrationRef.current?.abort();
    const stream = streamRef.current;
    if (!stream) return;
    if (filmTypeRef.current === "positive") {
      releaseCameraColor(); // slides have no base to hold the exposure for
      return;
    }
    const controller = new AbortController();
    calibrationRef.current = controller;
    autoCalibrateRef.current = true;
    setSearching(true);
    setBwHint(false);
    setCalibrationMessage("");
    let reported = false;
    trackFilmBase({
      stream,
      video: videoRef.current,
      filmType: filmTypeRef.current,
      held,
      signal: controller.signal,
      onBase: ({ base, region, lit, replaced }) => {
        heldRef.current = { base, lit };
        // The same base is measured again once the exposure is locked; only
        // count the first find and later corrections.
        applyBase(base, "auto", replaced ? "replaced" : reported ? null : "applied");
        reported = true;
        setAutoRegion(region);
        setSearching(false);
        setBwHint(false);
      },
      onSearch: ({ keep }) => {
        if (!keep) dropBase();
        setSearching(true);
        setBwHint(false);
        setCalibrationMessage("");
      },
      onHint: (hint) => {
        trackEvent("film_base_calibrate", { method: "auto", calibration_result: hint });
        setBwHint(hint === "bwFilm");
        setCalibrationMessage(hint === "noBase" ? "noBase" : "");
      },
      onLock: setCameraLocked,
      onView: (inView) => {
        filmInViewRef.current = inView;
      },
    }).catch((err) => {
      if (err.name === "AbortError") return;
      console.error("Film base tracking failed:", err);
      trackEvent("film_base_calibrate", { method: "auto", calibration_result: "error" });
      setSearching(false);
      setCalibrationMessage("noBase");
    }).finally(() => {
      filmInViewRef.current = null;
    });
  };

  const startSampling = async () => {
    calibrationRef.current?.abort();
    const controller = new AbortController();
    calibrationRef.current = controller;
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    const giveUp = (result, message) => {
      trackEvent("film_base_calibrate", { method: "manual", calibration_result: result });
      setCalibrating(false);
      // Automatic calibration was paused for this; carry on where it left off.
      if (autoCalibrateRef.current) startTracking(heldRef.current);
      setCalibrationMessage(message);
    };
    setCalibrating(true);
    setSearching(false);
    setBwHint(false);
    setCalibrationMessage("");
    setAutoRegion(null);
    try {
      // 凍結した画面での手動取樣は、その画面を維持する。
      const { ready, locked } = frozenRef.current
        ? { ready: true, locked: cameraLocked }
        : await prepareManualSample(stream, video, controller.signal);
      controller.signal.throwIfAborted();
      if (streamRef.current !== stream) return;
      setCameraLocked(locked);
      if (!ready) {
        giveUp("unstable", "unstable");
        return;
      }
      const frame = document.createElement("canvas");
      frame.width = video.videoWidth;
      frame.height = video.videoHeight;
      frame.getContext("2d").drawImage(video, 0, 0);
      calibrationFrameRef.current = frame;
      samplingRef.current = true;
      setArmSample(true);
      setPendingSample(null);
      setSampleWarning(null);
      setSamplePoint(null);
      setPanelOpen(false);
      setHudHidden(false);
      pushColorState();
      setCalibrating(false);
    } catch (err) {
      // Whoever aborted this has already moved the viewer to its next state.
      if (err.name !== "AbortError") giveUp("error", "noBase");
    }
  };

  const letScreenSleep = () => {
    letScreenSleepRef.current?.();
    letScreenSleepRef.current = null;
  };

  const reportProblem = (kind) => {
    trackEvent("camera_error", { error_type: kind });
    const blocked = kind === "permission" || kind === "unsupported";
    setProblem(blocked && isInAppBrowser(navigator.userAgent) ? "in_app" : kind);
  };

  const copyPageLink = async () => {
    const url = window.location.href;
    try {
      await navigator.clipboard.writeText(url);
      setLinkCopied(true);
    } catch {
      // In-app browsers, where this button matters most, often lack the
      // asynchronous clipboard API.
      const field = document.createElement("textarea");
      field.value = url;
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      setLinkCopied(document.execCommand("copy"));
      field.remove();
    }
  };

  const startCamera = async () => {
    if (starting) return;
    setStarting(true);
    setProblem(null);
    const autoFullscreen = shouldAutoFullscreen();
    if (autoFullscreen) {
      enterFullscreenPreview();
    }
    try {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        reportProblem("unsupported");
        if (autoFullscreen) exitFullscreenPreview();
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "environment",
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      const videoEl = videoRef.current;
      const canvas = canvasRef.current;
      if (!videoEl || !canvas) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;
      const track = stream.getVideoTracks()[0];
      try {
        imageCaptureRef.current =
          typeof window.ImageCapture === "function" && track
            ? new window.ImageCapture(track)
            : null;
      } catch {
        imageCaptureRef.current = null;
      }
      videoEl.srcObject = stream;
      await videoEl.play();
      frozenRef.current = false;
      setFrozen(false);
      while (!videoEl.videoWidth) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      trackEvent("camera_start", { film_type: filmTypeRef.current });
      setIsCameraOn(true);
      isCameraOnRef.current = true;
      processVideo();
      letScreenSleep();
      letScreenSleepRef.current = keepScreenAwake();
      recomputeGuideSoon();
      startTracking();
    } catch (err) {
      console.error("Camera Error:", err);
      reportProblem(cameraErrorKind(err));
      if (autoFullscreen) exitFullscreenPreview();
    } finally {
      setStarting(false);
    }
  };

  const stopCamera = () => {
    leaveSampling();
    setAutoCapture(false);
    setCameraLocked(false);
    pauseDrawing();
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    imageCaptureRef.current = null;
    const videoEl = videoRef.current;
    if (videoEl) videoEl.srcObject = null;
    frozenRef.current = false;
    setFrozen(false);
    letScreenSleep();
    resetCorrection();
    changeZoom(1); // turned and mirrored stays: the film will lie the same way again
    if (pipelineRef.current) {
      pipelineRef.current.clear();
    } else if (canvasRef.current) {
      const ctx = canvasRef.current.getContext("2d");
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    setIsCameraOn(false);
    isCameraOnRef.current = false;
    setGuideStyle(null);
    setPanelOpen(false);
    exitFullscreenPreview();
  };

  const toggleFreeze = () => {
    const videoEl = videoRef.current;
    if (!videoEl || !isCameraOn) return;
    if (frozenRef.current) {
      videoEl.play().catch(() => {});
      frozenRef.current = false;
      setFrozen(false);
    } else {
      videoEl.pause();
      redrawRef.current = true; // the last picture may not be on the canvas yet
      frozenRef.current = true;
      setFrozen(true);
    }
  };

  // ---- Capture & gallery -------------------------------------------------

  const blobFromCanvas = (canvas, type, quality) =>
    new Promise((resolve) => canvas.toBlob(resolve, type, quality));

  // Crop to the frame guide (in canvas pixel space) when a guide is active.
  const cropForGuide = (srcCanvas) => {
    const aspect = GUIDE_ASPECTS[guideRef.current];
    if (!aspect) return srcCanvas;
    const rect = fitRect(srcCanvas.width, srcCanvas.height, aspect, GUIDE_FRACTION);
    const out = document.createElement("canvas");
    out.width = Math.max(1, Math.round(rect.w));
    out.height = Math.max(1, Math.round(rect.h));
    const ctx = out.getContext("2d");
    if (!ctx) return srcCanvas;
    ctx.drawImage(
      srcCanvas,
      rect.x,
      rect.y,
      rect.w,
      rect.h,
      0,
      0,
      out.width,
      out.height
    );
    return out;
  };

  // The photo itself plus the thumbnail for the gallery strip.
  const encodeShot = async (srcCanvas) => {
    const canvas = cropForGuide(srcCanvas);
    const scale = Math.min(1, THUMB_HEIGHT / canvas.height);
    const small = document.createElement("canvas");
    small.width = Math.max(1, Math.round(canvas.width * scale));
    small.height = Math.max(1, Math.round(canvas.height * scale));
    small.getContext("2d")?.drawImage(canvas, 0, 0, small.width, small.height);
    const [blob, thumb] = await Promise.all([
      blobFromCanvas(canvas, ...PHOTO_FORMATS[formatRef.current]),
      blobFromCanvas(small, "image/jpeg", 0.8),
    ]);
    const { width, height } = canvas;
    return blob && { blob, thumb: thumb ?? blob, width, height };
  };

  const ensureCapturePipeline = () => {
    if (capturePipelineRef.current?.isLost() === false) return capturePipelineRef.current;
    const canvas = document.createElement("canvas");
    const pipeline = createWebGLPipeline(canvas);
    if (pipeline) {
      captureCanvasRef.current = canvas;
      capturePipelineRef.current = pipeline;
    }
    return pipeline;
  };

  // Runs a full-resolution still through the same shader settings as the live
  // preview. Returns null when the two can't be lined up.
  const processStill = async (photoBlob) => {
    const pipeline = ensureCapturePipeline();
    if (!pipeline) return null;
    const { videoWidth, videoHeight } = videoRef.current;
    let bitmap = await createImageBitmap(photoBlob);
    // Cut the still down to what the preview showed, so the saved photo matches
    // the framing (and the frame guide) on screen.
    const crop = previewCrop(bitmap.width, bitmap.height, videoWidth, videoHeight);
    if (!crop) {
      bitmap.close();
      return null;
    }
    const scale = Math.min(1, pipeline.maxTextureSize / Math.max(crop.w, crop.h));
    if (scale < 1 || crop.w < bitmap.width || crop.h < bitmap.height) {
      const cropped = await createImageBitmap(
        bitmap,
        Math.round(crop.x),
        Math.round(crop.y),
        Math.round(crop.w),
        Math.round(crop.h),
        {
          resizeWidth: Math.max(1, Math.floor(crop.w * scale)),
          resizeHeight: Math.max(1, Math.floor(crop.h * scale)),
        }
      );
      bitmap.close();
      bitmap = cropped;
    }
    pipeline.setCorrection(currentCorrection());
    pipeline.setAdjust({
      ev: evRef.current,
      filmType: FILM_TYPE_INDEX[filmTypeRef.current] ?? 0,
    });
    pipeline.setView(viewRef.current);
    pipeline.renderFrame(bitmap);
    bitmap.close();
    return encodeShot(captureCanvasRef.current);
  };

  // Returns null where the browser can't take full-resolution stills.
  const highResShot = async (onTaken) => {
    const imageCapture = imageCaptureRef.current;
    if (!imageCapture || !ensureCapturePipeline()) return null;
    const photoBlob = await imageCapture.takePhoto();
    onTaken();
    const image = await processStill(photoBlob);
    if (!capturePipelineRef.current.isLost()) return image;
    // So large a photo can use up the memory, and then it comes out black.
    const secondTry = await processStill(photoBlob);
    return capturePipelineRef.current.isLost() ? null : secondTry;
  };

  const signalCapture = () => {
    setFlash(true);
    window.setTimeout(() => setFlash(false), FLASH_MS);
    try {
      navigator.vibrate?.(40);
    } catch {
      // Vibration is best-effort.
    }
  };

  // What the frame guide shows now, as the automatic shutter looks at it.
  const sampleGuide = () => {
    const canvas = canvasRef.current;
    const aspect = GUIDE_ASPECTS[guideRef.current] ?? canvas.width / canvas.height;
    const rect = fitRect(canvas.width, canvas.height, aspect, GUIDE_FRACTION);
    const part = displayRectToSource(
      {
        x: rect.x / canvas.width,
        y: rect.y / canvas.height,
        w: rect.w / canvas.width,
        h: rect.h / canvas.height,
      },
      viewRef.current
    );
    return readSample(videoRef.current, part);
  };

  // Runs from a timer too, so it must not rely on anything but refs.
  const captureShot = async (trigger) => {
    if (!isCameraOnRef.current || capturingRef.current) return;
    capturingRef.current = true;
    setCapturing(true);
    // A tap is answered at once. But while photos are captured automatically, the
    // signal means that the film may be moved on, so it waits for the photo.
    const moveOnSignal = shutterRef.current !== null;
    if (!moveOnSignal) signalCapture();
    let taken = false;
    const onTaken = () => {
      if (taken || !moveOnSignal) return;
      taken = true;
      if (trigger === "manual") shutterRef.current?.skip(sampleGuide());
      signalCapture();
      setAutoPhase("next");
    };
    let image = null;
    let method = "preview";
    // A frozen preview must save exactly what is on screen; takePhoto would
    // capture the live sensor instead.
    if (!frozenRef.current) {
      try {
        image = await highResShot(onTaken);
        if (image) method = "full_res";
      } catch {
        image = null;
      }
    }
    if (!image && canvasRef.current) {
      try {
        drawPicture();
        const pipeline = pipelineRef.current;
        const encoded = encodeShot(canvasRef.current); // copies the picture first
        onTaken();
        image = await encoded;
        if (pipeline?.isLost()) image = null; // it is black
      } catch {
        image = null;
      }
    }
    if (image) {
      shotSeqRef.current += 1;
      const createdAt = Date.now();
      const number = Math.max(0, ...shotsRef.current.map((shot) => shot.number)) + 1;
      const shot = { id: `${createdAt}-${shotSeqRef.current}`, createdAt, number, ...image };
      setShots((prev) => mergeShots([shot], prev));
      keepShots([shot]);
      trackEvent("frame_capture", { method, trigger, film_type: filmTypeRef.current });
    }
    capturingRef.current = false;
    setCapturing(false);
  };

  const toggleAutoCapture = () => {
    if (!autoCapture) {
      trackEvent("auto_capture_start", { film_type: filmTypeRef.current });
      // The guide shows where the frame has to be, and what will be saved.
      if (guideRef.current === "off") changeGuide("3:2");
      // Held sideways, the controls would hide part of it. A tap brings them back.
      if (isFullscreen && window.matchMedia("(max-height: 500px)").matches) setHudHidden(true);
      setAutoPhase("aim");
    }
    setAutoCapture(!autoCapture);
  };

  const keepShots = (list) => {
    saveShots(list).catch(() => setShotsVolatile(true));
  };

  const downloadShot = (shot) => {
    trackEvent("shot_download");
    const url = URL.createObjectURL(shot.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = shotFileName(shot);
    link.click();
    // Browsers read the blob after click() returns, so let go of it later.
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const shareShot = async (shot) => {
    try {
      const file = new File([shot.blob], shotFileName(shot), { type: shot.blob.type });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] });
        trackEvent("share", { method: "web_share", content_type: "image" });
      }
    } catch {
      // User cancelled or share failed; nothing to clean up.
    }
  };

  const removeShots = (gone) => {
    const ids = gone.map((shot) => shot.id);
    setShots((prev) => prev.filter((shot) => !ids.includes(shot.id)));
    setRemovedShots(gone);
    deleteShots(ids).catch(() => {});
  };

  const undoRemove = () => {
    const current = shotsRef.current;
    setShots((prev) => restoreShots(removedShots, prev));
    keepShots(restoreShots(removedShots, current).filter((shot) => !current.includes(shot)));
    setRemovedShots([]);
    if (photoId) setPhotoId(removedShots[0].id);
  };

  const openPhoto = (id) => {
    trackEvent("shot_open");
    setPhotoId(id);
  };

  const closePhoto = () => {
    setPhotoId(null);
    // Return to the photo that was on show last, not to the one that was tapped.
    requestAnimationFrame(() => document.getElementById(`shot-${photoId}`)?.focus());
  };

  const removeOpenPhoto = (shot) => {
    const index = shots.indexOf(shot);
    const neighbor = shots[index + 1] ?? shots[index - 1];
    removeShots([shot]);
    setPhotoId(neighbor?.id ?? null);
  };

  const showContactSheet = async () => {
    trackEvent("contact_sheet", { frames: shots.length });
    setMakingSheet(true);
    try {
      setSheet(await makeContactSheet(shots));
    } catch (err) {
      console.error("Contact sheet failed:", err);
    } finally {
      setMakingSheet(false);
    }
  };

  const saveAllShots = async () => {
    // Slight spacing keeps browsers from coalescing/blocking the downloads.
    for (const shot of [...shotsRef.current].reverse()) {
      downloadShot(shot);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  };

  // ---- Pointer input: tap-to-sample, drag-to-pan, pinch-to-zoom ----------

  const sampleAtClient = (clientX, clientY) => {
    const source = calibrationFrameRef.current;
    const canvas = canvasRef.current;
    if (!source || !canvas) return;
    const norm = clientToContentNorm(canvas, clientX, clientY);
    if (!norm || norm.x < 0 || norm.x > 1 || norm.y < 0 || norm.y > 1) return;
    const src = displayToSource(norm.x, norm.y, viewRef.current);
    const result = manualSampleResult(source, src.u, src.v, filmTypeRef.current);
    setPendingSample(result.base ?? null);
    setSampleWarning(result.warning ?? null);
    setCalibrationMessage(result.reason || "");
    const rect = viewportRef.current.getBoundingClientRect();
    setSamplePoint({ x: clientX - rect.left, y: clientY - rect.top });
    const loupe = loupeRef.current;
    if (loupe) {
      const ctx = loupe.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      const size = Math.max(24, source.width / 24);
      ctx.clearRect(0, 0, 120, 120);
      ctx.drawImage(source, src.u * source.width - size / 2, src.v * source.height - size / 2, size, size, 0, 0, 120, 120);
    }
  };

  const leaveSampling = () => {
    calibrationRef.current?.abort();
    setCalibrating(false);
    samplingRef.current = false;
    calibrationFrameRef.current = null;
    setArmSample(false);
    setPendingSample(null);
    setSampleWarning(null);
    setSamplePoint(null);
    setCalibrationMessage("");
    pushColorState();
  };

  const cancelSample = () => {
    leaveSampling();
    // Getting ready may have changed the exposure, so check the base again while
    // the previous correction stays in place.
    if (autoCalibrateRef.current) startTracking(heldRef.current);
  };

  const confirmSample = () => {
    if (!pendingSample) return;
    const base = pendingSample;
    leaveSampling();
    autoCalibrateRef.current = false;
    applyBase(base, "manual");
  };

  const onPointerDown = (e) => {
    if (!isCameraOnRef.current) return;
    const st = pointerStateRef.current;
    if (samplingRef.current) sampleAtClient(e.clientX, e.clientY);
    try {
      canvasRef.current?.setPointerCapture?.(e.pointerId);
    } catch {
      // 捕捉できない場合もタップした領域の取様は維持する。
    }
    st.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (st.pointers.size === 1) {
      st.moved = false;
      st.downX = e.clientX;
      st.downY = e.clientY;
    } else if (st.pointers.size === 2) {
      const pts = [...st.pointers.values()];
      st.lastDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      st.moved = true;
    }
  };

  const onPointerMove = (e) => {
    const st = pointerStateRef.current;
    const prev = st.pointers.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    st.pointers.set(e.pointerId, cur);
    if (Math.hypot(cur.x - st.downX, cur.y - st.downY) > TAP_SLOP_PX) {
      st.moved = true;
    }
    if (samplingRef.current) {
      if (st.pointers.size === 1) sampleAtClient(e.clientX, e.clientY);
      return;
    }
    if (st.pointers.size === 2) {
      const pts = [...st.pointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (st.lastDist > 0 && dist > 0) {
        changeZoom(viewRef.current.zoom * (dist / st.lastDist));
      }
      st.lastDist = dist;
      // Each finger contributes half of the two-finger pan.
      applyPanDelta((cur.x - prev.x) / 2, (cur.y - prev.y) / 2);
    } else if (st.pointers.size === 1 && st.moved && !samplingRef.current) {
      applyPanDelta(cur.x - prev.x, cur.y - prev.y);
    }
  };

  const onPointerUp = (e) => {
    const st = pointerStateRef.current;
    if (!st.pointers.has(e.pointerId)) return;
    st.pointers.delete(e.pointerId);
    try {
      canvasRef.current?.releasePointerCapture?.(e.pointerId);
    } catch {
      // ブラウザが既に捕捉を解除していても確認操作へ進める。
    }
    if (st.pointers.size === 0) {
      if (e.type === "pointercancel") {
        st.lastDist = 0;
        st.moved = false;
        return;
      }
      if (samplingRef.current) {
        sampleAtClient(e.clientX, e.clientY);
      } else if (!st.moved && isFullscreen) {
        // Tap toggles the control overlay, like a video player.
        setHudHidden((v) => !v);
      }
      st.lastDist = 0;
      st.moved = false;
    }
  };

  const toggleSample = () => {
    if (samplingRef.current || calibrating) cancelSample();
    else startSampling();
  };

  // Desktop wheel zoom; React's synthetic wheel listener is passive, so we
  // attach our own to be able to preventDefault page scroll.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const onWheel = (e) => {
      if (!isCameraOnRef.current || samplingRef.current) return;
      e.preventDefault();
      const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
      changeZoom(viewRef.current.zoom * factor);
    };
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => canvas.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [surface]);

  // Pause the render loop while the tab is hidden; resume when it returns.
  useEffect(() => {
    const onVisibility = () => (document.hidden ? pauseDrawing() : resumePreview());
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Hold the picture while a large photo covers it. People lower the phone to
  // look at a photo, and the film base must not be searched on the table.
  const photoOpen = photoId !== null || sheet !== null;
  useEffect(() => {
    if (!photoOpen) return;
    coveredRef.current = true;
    pauseDrawing();
    videoRef.current?.pause();
    return () => {
      coveredRef.current = false;
      resumePreview();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photoOpen]);

  // Until the base is found the colors are wrong, but don't wait for it forever.
  const baseExpected =
    searching && filmType !== "positive" && sampleSource === "none" && !calibrationMessage && !bwHint;
  useEffect(() => {
    autoReadyRef.current = !calibrating && !armSample && !baseExpected;
  }, [calibrating, armSample, baseExpected]);

  // Automatic capture: watch the picture inside the frame guide.
  useEffect(() => {
    if (!autoCapture || !isCameraOn) return;
    const shutter = createAutoShutter();
    shutterRef.current = shutter;
    let filmWasInView = false;
    let lastTime = -1;
    const timer = setInterval(() => {
      const video = videoRef.current;
      if (!autoReadyRef.current || capturingRef.current || video.paused) return;
      if (video.currentTime === lastTime) return; // no new picture, which isn't the same as a still one
      lastTime = video.currentTime;
      // Where the film's edge showed last time but doesn't now, this may be a table.
      const doubtful = filmWasInView && filmInViewRef.current === false;
      const signal = shutter.push(sampleGuide(), performance.now(), { doubtful });
      if (signal !== "shoot") {
        setAutoPhase(signal);
        return;
      }
      filmWasInView = filmInViewRef.current;
      captureShot("auto");
    }, SAMPLE_MS);
    return () => {
      clearInterval(timer);
      shutterRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoCapture, isCameraOn]);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    const observer = new ResizeObserver(() => recomputeGuideSoon());
    observer.observe(viewport);
    return () => observer.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    recomputeGuideSoon();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guide, isCameraOn, isFullscreen]);

  // On small laptops the panel opens below the edge of the screen.
  useEffect(() => {
    if (panelOpen && !isFullscreen) panelRef.current?.scrollIntoView({ block: "nearest" });
  }, [panelOpen, isFullscreen]);

  useEffect(() => {
    const videoEl = videoRef.current;
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      calibrationRef.current?.abort();
      if (videoEl?.srcObject) {
        videoEl.srcObject.getTracks().forEach((track) => track.stop());
      }
      letScreenSleep();
      capturePipelineRef.current?.dispose();
      capturePipelineRef.current = null;
    };
  }, []);

  const problemText = {
    unsupported: t.cameraUnsupported,
    permission: t.errorPermission,
    no_camera: t.errorNoCamera,
    busy: t.errorCameraBusy,
    in_app: t.errorInApp,
    other: t.cameraError,
  }[problem];

  const showColorControls = isCameraOn;
  const showNegativeControls = showColorControls && filmType !== "positive";

  let statusLabel = t.statusUncorrected;
  if (sampleSource === "auto") statusLabel = t.baseAutoLocked;
  if (sampleSource === "manual") statusLabel = t.baseManualLocked;
  if (calibrating || (searching && !frozen && !calibrationMessage)) statusLabel = t.findingBase;

  // What to do next while photos are captured automatically.
  let autoHint = { aim: t.autoAim, hold: t.autoHold, next: t.autoNext }[autoPhase];
  if (calibrating || baseExpected) autoHint = t.findingBase;
  const showAutoHint = autoCapture && !armSample && !frozen && !bwHint;

  const undoBar = removedShots.length > 0 && (
    <div className="viewer__undo" role="status">
      <span>{t.shotsDeleted}</span>
      <button type="button" onClick={undoRemove} className="btn btn--small">
        {t.undo}
      </button>
    </div>
  );

  const adjusting = isFullscreen && isCameraOn && panelOpen && !hudHidden;

  return (
    <div
      ref={viewerRef}
      className={`viewer${isFullscreen ? " viewer--fullscreen" : ""}${isCameraOn ? " viewer--active" : ""}${armSample ? " viewer--sampling" : ""}${adjusting ? " viewer--adjusting" : ""}`}
    >
      {insecureContext && (
        <p className="viewer__notice" role="status">
          {t.insecureNotice}
        </p>
      )}
      <div className="viewer__viewport" ref={viewportRef}>
        <video
          ref={videoRef}
          className="viewer__video"
          playsInline
          muted
          aria-label={t.videoAria}
        />
        <canvas
          key={surface.id}
          ref={canvasRef}
          className={`viewer__canvas${armSample ? " viewer__canvas--sampling" : ""}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          aria-label={t.canvasAria}
        />
        {guideStyle && !armSample && (
          <div
            className={`viewer__guide${showAutoHint ? ` viewer__guide--${autoPhase}` : ""}`}
            style={guideStyle}
            aria-hidden="true"
          />
        )}
        {armSample && (
          <>
            <div className="viewer__sample-help" role="status">{filmType === "bw" ? t.sampleHintBw : t.sampleHint}</div>
            <div className="viewer__loupe" aria-hidden="true" hidden={!samplePoint}>
              <canvas ref={loupeRef} width={120} height={120} />
              <span />
            </div>
            {samplePoint && <div className="viewer__sample-target" style={{ left: samplePoint.x, top: samplePoint.y }} aria-hidden="true" />}
          </>
        )}
        {autoRegion && !armSample && zoomUi === 1 && !mirror && viewRef.current.rotate === 0 && (() => {
          const rect = canvasRef.current && contentRect(canvasRef.current);
          const viewport = viewportRef.current?.getBoundingClientRect();
          return rect && viewport && <div className="viewer__auto-region" aria-label={t.detectedBase} style={{ left: rect.left - viewport.left + autoRegion.x * rect.width, top: rect.top - viewport.top + autoRegion.y * rect.height, width: Math.max(16, autoRegion.width * rect.width), height: Math.max(16, autoRegion.height * rect.height) }} />;
        })()}
        {showAutoHint && (
          <p className="viewer__auto-hint" role="status">
            {autoPhase === "next" && !capturing && shots.length > 0 && (
              <bdi dir="ltr">#{shots[0].number} </bdi>
            )}
            {autoHint}
            {calibrationMessage && (
              <span className="viewer__status-detail">{t[`sampleError_${calibrationMessage}`]}</span>
            )}
          </p>
        )}
        {flash && <div className="viewer__flash" aria-hidden="true" />}
        {isCameraOn && isFullscreen && hudHidden && (
          <button
            type="button"
            className="viewer__hud-reveal"
            onClick={() => setHudHidden(false)}
            aria-label={t.showControls}
          >
            ⋯
          </button>
        )}
        {!isCameraOn && (
          <div className="viewer__placeholder">
            {problem ? (
              <p className="viewer__problem" role="alert">{problemText}</p>
            ) : (
              <p>{t.placeholder}</p>
            )}
            {problem === "in_app" && (
              <button type="button" onClick={copyPageLink} className="btn btn--primary">
                {linkCopied ? t.linkCopied : t.copyLink}
              </button>
            )}
            <button
              type="button"
              onClick={startCamera}
              disabled={insecureContext || starting}
              className={`btn viewer__start-button${problem === "in_app" ? "" : " btn--primary"}`}
            >
              {starting ? t.startingCamera : t.startCamera}
            </button>
            {problem ? (
              <a
                href={siteConfig.negativeConverterUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                {t.convertPhotos}
              </a>
            ) : (
              <>
                <p className="viewer__placeholder-sub">{t.placeholderSub}</p>
                {!starting && <LightPageLink locale={locale}>{t.lightLink}</LightPageLink>}
              </>
            )}
          </div>
        )}
      </div>
      <div
        className={`viewer__hud${
          isFullscreen && hudHidden ? " viewer__hud--hidden" : ""
        }`}
      >
        {armSample ? (
          <div className="viewer__sample-actions">
            <p id="sample-feedback" role="status">{calibrationMessage ? t[`sampleError_${calibrationMessage}`] : sampleWarning ? t.sampleWarningTextured : pendingSample ? t.sampleReady : t.sampleHintShort}</p>
            <button type="button" className="btn" onClick={cancelSample}>{t.cancelCalibration}</button>
            <button type="button" className="btn btn--primary" disabled={!pendingSample} aria-describedby="sample-feedback" onClick={confirmSample}>{t.useSample}</button>
          </div>
        ) : <div className="viewer__controls">
          {isCameraOn && (
            <button type="button" onClick={stopCamera} className="btn viewer__stop-button">
              {t.stopCamera}
            </button>
          )}
          {showNegativeControls && (
            <button
              type="button"
              onClick={toggleSample}
              className={`btn viewer__sample-button${
                armSample ? " btn--primary" : ""
              }`}
              aria-pressed={armSample}
            >
              {calibrating ? t.cancelCalibration : t.calibrate}
            </button>
          )}
          {isCameraOn && (
            <button
              type="button"
              onClick={toggleFreeze}
              disabled={calibrating}
              className={`btn viewer__freeze-button${frozen ? " btn--primary" : ""}`}
              aria-pressed={frozen}
            >
              {frozen ? t.resume : t.freeze}
            </button>
          )}
          {isCameraOn && (
            <button
              type="button"
              onClick={() => captureShot("manual")}
              disabled={capturing || calibrating || armSample}
              className="btn viewer__capture-button"
            >
              {t.capture}
            </button>
          )}
          {isCameraOn && (
            <button
              type="button"
              onClick={toggleAutoCapture}
              className={`btn viewer__auto-button${autoCapture ? " btn--primary" : ""}`}
              aria-pressed={autoCapture}
            >
              {t.autoCapture}
            </button>
          )}
          <a
            className="btn viewer__converter-link"
            href={siteConfig.negativeConverterUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t.openConverterAria}
          >
            {t.openConverter}
          </a>
          {isCameraOn && (
            <button
              type="button"
              onClick={() => setPanelOpen((v) => !v)}
              disabled={calibrating}
              className={`btn viewer__adjust-button${panelOpen ? " btn--primary" : ""}`}
              aria-expanded={panelOpen}
            >
              {t.adjust}
            </button>
          )}
          {(isCameraOn || isFullscreen) && (
            <button
              type="button"
              onClick={() =>
                isFullscreen ? exitFullscreenPreview() : enterFullscreenPreview()
              }
              className="btn viewer__fullscreen-button"
              aria-pressed={isFullscreen}
            >
              {isFullscreen ? t.exitFullscreen : t.fullscreen}
            </button>
          )}
        </div>}
        {isCameraOn && panelOpen && (
          <div className="viewer__panel" ref={panelRef}>
            <AdjustSlider
              label={t.brightness}
              value={ev}
              initial={0}
              text={`${ev >= 0 ? "+" : ""}${ev.toFixed(1)}`}
              resetLabel={t.reset}
              onChange={changeEv}
              min={EV_MIN}
              max={EV_MAX}
              step={EV_STEP}
              aria-label={t.brightnessAria}
            />
            {showNegativeControls && isCorrected && (
              <AdjustSlider
                label={t.contrast}
                value={gamma}
                initial={DEFAULT_GAMMA}
                text={gamma.toFixed(2)}
                resetLabel={t.reset}
                onChange={changeGamma}
                min={GAMMA_MIN}
                max={GAMMA_MAX}
                step={GAMMA_STEP}
                aria-label={t.contrastAria}
              />
            )}
            <AdjustSlider
              label={t.zoom}
              value={zoomUi}
              initial={1}
              text={`${zoomUi.toFixed(1)}×`}
              resetLabel={t.reset}
              onChange={changeZoom}
              min={1}
              max={MAX_ZOOM}
              step={0.1}
              aria-label={t.zoomAria}
            />
            <label className="viewer__field">
              <span>{t.filmType}</span>
              <select
                value={filmType}
                onChange={(e) => changeFilmType(e.target.value)}
              >
                <option value="color">{t.filmColor}</option>
                <option value="bw">{t.filmBw}</option>
                <option value="positive">{t.filmPositive}</option>
              </select>
            </label>
            <label className="viewer__field">
              <span>{t.frameGuide}</span>
              <select value={guide} onChange={(e) => changeGuide(e.target.value)}>
                <option value="off">{t.guideOff}</option>
                <option value="3:2">3:2 · 135</option>
                <option value="1:1">1:1 · 6×6</option>
                <option value="4:3">4:3 · 6×4.5</option>
                <option value="5:4">5:4 · 4×5</option>
              </select>
            </label>
            <button type="button" onClick={rotateView} className="btn btn--small">
              ⟳ {t.rotate}
            </button>
            <button
              type="button"
              onClick={toggleMirror}
              className={`btn btn--small${mirror ? " btn--primary" : ""}`}
              aria-pressed={mirror}
            >
              ⇄ {t.mirror}
            </button>
            {showNegativeControls && (
              <button
                type="button"
                className="btn btn--small"
                disabled={calibrating || frozen}
                onClick={() => {
                  setPanelOpen(false);
                  dropBase();
                  startTracking();
                }}
              >
                {t.findBaseAgain}
              </button>
            )}
            {showNegativeControls && isCorrected && (
              <button
                type="button"
                onClick={() => {
                  resetCorrection();
                  releaseCameraColor();
                }}
                className="btn btn--small"
              >
                {t.resetColorCast}
              </button>
            )}
            <label className="viewer__field">
              <span>{t.photoFormat}</span>
              <select value={format} onChange={(e) => changeFormat(e.target.value)}>
                <option value="jpeg">JPEG</option>
                <option value="png">{t.formatPng}</option>
              </select>
            </label>
          </div>
        )}
        {undoBar}
        {shots.length > 0 && (
          <div className="viewer__gallery">
            <div className="viewer__gallery-header">
              <p className="viewer__gallery-title">
                {t.gallery} ({shots.length})
              </p>
              <div className="viewer__gallery-actions">
                {shots.length > 1 && (
                  <button
                    type="button"
                    onClick={showContactSheet}
                    disabled={makingSheet}
                    className="btn btn--small"
                  >
                    {makingSheet ? `${t.contactSheet}…` : t.contactSheet}
                  </button>
                )}
                <button
                  type="button"
                  onClick={saveAllShots}
                  className="btn btn--small"
                >
                  {t.saveAll}
                </button>
                <button
                  type="button"
                  onClick={() => removeShots(shots)}
                  className="btn btn--small"
                >
                  {t.clearAll}
                </button>
              </div>
            </div>
            <p
              className={`viewer__gallery-note${shotsVolatile ? " viewer__gallery-note--warning" : ""}`}
            >
              {shotsVolatile ? t.galleryVolatile : t.galleryNote}
            </p>
            <div className="viewer__gallery-strip">
              {shots.map((shot) => (
                <figure key={shot.id} className="viewer__shot">
                  <button
                    type="button"
                    id={`shot-${shot.id}`}
                    onClick={() => openPhoto(shot.id)}
                    className="viewer__shot-open"
                    title={t.viewPhoto}
                  >
                    <ShotImage shot={shot} alt={`${t.shotAlt} ${shot.number}`} />
                    <span className="viewer__shot-number" aria-hidden="true">
                      {shot.number}
                    </span>
                  </button>
                  <div className="viewer__shot-actions">
                    <button
                      type="button"
                      onClick={() => downloadShot(shot)}
                      className="btn btn--small"
                      title={t.savePhoto}
                      aria-label={t.savePhoto}
                    >
                      ↓
                    </button>
                    {canShareFiles && (
                      <button
                        type="button"
                        onClick={() => shareShot(shot)}
                        className="btn btn--small"
                        title={t.share}
                        aria-label={t.share}
                      >
                        ↗
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeShots([shot])}
                      className="btn btn--small"
                      title={t.deleteShot}
                      aria-label={t.deleteShot}
                    >
                      ✕
                    </button>
                  </div>
                </figure>
              ))}
            </div>
          </div>
        )}
      </div>
      {showNegativeControls && !armSample && !showAutoHint && !(isFullscreen && hudHidden) && (
        <div className="viewer__status">
          <p role="status">
            {bwHint ? t.bwFilmHint : statusLabel}
            {calibrationMessage && <span className="viewer__status-detail">{t[`sampleError_${calibrationMessage}`]}</span>}
            {isCorrected && !calibrating && !searching && <span className="viewer__status-detail">{cameraLocked ? t.cameraColorLocked : t.cameraColorAuto}</span>}
          </p>
          {bwHint && (
            <button type="button" className="btn btn--small" onClick={() => changeFilmType("bw")}>
              {t.switchToBw}
            </button>
          )}
        </div>
      )}
      {sheet && (
        <PhotoViewer
          shots={[sheet]}
          currentId={sheet.id}
          labels={t}
          canShare={canShareFiles}
          onSave={downloadShot}
          onShare={shareShot}
          onClose={() => setSheet(null)}
        />
      )}
      {photoId !== null && (
        <PhotoViewer
          shots={shots}
          currentId={photoId}
          labels={t}
          canShare={canShareFiles}
          onShow={setPhotoId}
          onSave={downloadShot}
          onShare={shareShot}
          onRemove={removeOpenPhoto}
          onClose={closePhoto}
        >
          {undoBar}
        </PhotoViewer>
      )}
    </div>
  );
}
