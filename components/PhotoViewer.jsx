import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import ShotImage from "@/components/ShotImage";
import { partAt, scrollFor, zoomLevels } from "@/lib/photo-zoom";
import { useThemeColor } from "@/lib/theme-color";

const TAP_SLOP_PX = 8;
const DOUBLE_TAP_MS = 350;
const KEY_PAN_PX = 120;
const ARROW_KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const currentIndex = (track) => Math.round(Math.abs(track.scrollLeft) / track.clientWidth);

// The photo in view, the space it has, and the scales that make sense for it.
function measure(track) {
  const slide = track.children[currentIndex(track)];
  const img = slide.firstElementChild;
  const box = slide.getBoundingClientRect();
  const { naturalWidth: width, naturalHeight: height } = img;
  const levels = zoomLevels(box, { width, height }, window.devicePixelRatio);
  const scale = img.style.width ? parseFloat(img.style.width) / width : levels.fit;
  return { slide, img, box, width, height, scale, ...levels };
}

function partUnder(track, x, y) {
  const { slide, box, width, height, scale } = measure(track);
  return [
    partAt(x - box.left, box.width, width * scale, slide.scrollLeft),
    partAt(y - box.top, box.height, height * scale, slide.scrollTop),
  ];
}

// Enlarges the photo in view and keeps `part` of it under the given point. Any
// scale that is too small shows the whole photo. Tells whether it is enlarged.
function zoomTo(track, scale, x, y, part = partUnder(track, x, y)) {
  const { slide, img, box, fit, max, ...photo } = measure(track);
  const enlarged = scale > fit;
  const width = photo.width * Math.min(scale, max);
  const height = photo.height * Math.min(scale, max);
  img.style.width = enlarged ? `${width}px` : "";
  img.style.height = enlarged ? `${height}px` : "";
  slide.scrollLeft = scrollFor(part[0], x - box.left, box.width, width);
  slide.scrollTop = scrollFor(part[1], y - box.top, box.height, height);
  return enlarged;
}

function goTo(track, index) {
  zoomTo(track, 0, 0, 0);
  const slide = track.children[index];
  if (slide) track.scrollLeft = slide.offsetLeft;
}

// Non-breaking spaces, so that a narrow column breaks only at the dots.
const describe = ({ width, height, blob }) =>
  [
    width && `${width}\u00a0×\u00a0${height}`,
    blob.type.replace("image/", "").toUpperCase(),
    `${(blob.size / 1e6).toFixed(1)}\u00a0MB`,
  ]
    .filter(Boolean)
    .join(" · ");

// A captured photo or a contact sheet on the whole screen, to check it before
// saving. The browser does the scrolling, from photo to photo and across an
// enlarged one, as it does everywhere else on the phone. Only the zoom is ours.
export default function PhotoViewer({
  shots,
  currentId,
  labels,
  canShare,
  onShow,
  onSave,
  onShare,
  onRemove,
  onClose,
  children,
}) {
  useThemeColor("#000000");
  const dialogRef = useRef(null);
  const trackRef = useRef(null);
  const dragRef = useRef({});
  const lastTapRef = useRef(-DOUBLE_TAP_MS);
  const [enlarged, setEnlarged] = useState(false);
  const index = shots.findIndex((shot) => shot.id === currentId);
  const shot = shots[index];

  useLayoutEffect(() => {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }, []);

  // When the viewer opens, and when a photo is deleted or brought back.
  useLayoutEffect(() => {
    goTo(trackRef.current, index);
    setEnlarged(false);
    // Scrolling changes `index` too, and must not be interrupted.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shots]);

  // React listens passively, which can't keep the browser from zooming the page.
  useEffect(() => {
    const track = trackRef.current;
    let pinch = null;
    const span = ([a, b]) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const middle = ([a, b]) => [(a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2];

    const onTouchStart = ({ touches }) => {
      pinch = null;
      if (touches.length !== 2) return;
      const { scale } = measure(track);
      pinch = { from: scale / span(touches), part: partUnder(track, ...middle(touches)) };
    };
    const onTouchMove = (event) => {
      const { touches } = event;
      // Not cancelable: the browser is scrolling already and won't stop.
      if (!pinch || touches.length !== 2 || !event.cancelable) return;
      event.preventDefault();
      setEnlarged(zoomTo(track, pinch.from * span(touches), ...middle(touches), pinch.part));
    };
    const onWheel = (event) => {
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      event.preventDefault();
      // A pinch on a trackpad arrives as small wheel steps with ctrlKey set.
      const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.01 : 0.002));
      const { scale } = measure(track);
      setEnlarged(zoomTo(track, scale * factor, event.clientX, event.clientY));
    };
    const onKeyDown = (event) => {
      const [dx, dy] = ARROW_KEYS[event.key] ?? [];
      if (dx === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const { slide, scale, fit } = measure(track);
      if (scale > fit) {
        slide.scrollBy(dx * KEY_PAN_PX, dy * KEY_PAN_PX);
      } else if (dx) {
        const rtl = getComputedStyle(track).direction === "rtl";
        goTo(track, currentIndex(track) + (rtl ? -dx : dx));
      }
    };

    track.addEventListener("touchstart", onTouchStart, { passive: true });
    track.addEventListener("touchmove", onTouchMove, { passive: false });
    track.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      track.removeEventListener("touchstart", onTouchStart);
      track.removeEventListener("touchmove", onTouchMove);
      track.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const step = (by) => {
    goTo(trackRef.current, index + by);
    setEnlarged(false);
  };

  const toggleZoom = (x, y) => {
    const { close } = measure(trackRef.current);
    setEnlarged(zoomTo(trackRef.current, enlarged ? 0 : close, x, y));
  };

  const toggleZoomInMiddle = () => {
    const { box } = measure(trackRef.current);
    toggleZoom(box.left + box.width / 2, box.top + box.height / 2);
  };

  const onScroll = () => {
    const next = shots[currentIndex(trackRef.current)];
    if (next && next.id !== currentId) onShow(next.id);
  };

  // Touch pans by itself; a mouse has to drag.
  const onPointerDown = (event) => {
    const { slide } = measure(trackRef.current);
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      left: slide.scrollLeft,
      top: slide.scrollTop,
      moved: false,
    };
    if (event.pointerType === "mouse") trackRef.current.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event) => {
    if (event.pointerType !== "mouse" || !event.buttons) return;
    const drag = dragRef.current;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    drag.moved ||= Math.hypot(dx, dy) > TAP_SLOP_PX;
    if (drag.moved) measure(trackRef.current).slide.scrollTo(drag.left - dx, drag.top - dy);
  };

  const onClick = (event) => {
    if (dragRef.current.moved) return;
    // One tap is enough, but many people double-tap: don't zoom back out.
    if (event.timeStamp - lastTapRef.current < DOUBLE_TAP_MS) return;
    lastTapRef.current = event.timeStamp;
    toggleZoom(event.clientX, event.clientY);
  };

  return (
    <dialog ref={dialogRef} className="photo" aria-label={labels.gallery} onClose={onClose}>
      <div className="photo__bar">
        <p className="photo__info">
          {shot.number && (
            <strong role="status">
              <bdi dir="ltr">#{shot.number}</bdi>
            </strong>
          )}
          <bdi dir="ltr">{describe(shot)}</bdi>
        </p>
        <button
          type="button"
          className="round photo__zoom"
          onClick={toggleZoomInMiddle}
          title={labels.zoom}
          aria-label={labels.zoom}
          aria-pressed={enlarged}
        >
          <Icon name={enlarged ? "zoomOut" : "zoomIn"} />
        </button>
        <button
          type="button"
          className="round"
          onClick={onClose}
          title={labels.closePhoto}
          aria-label={labels.closePhoto}
        >
          <Icon name="close" />
        </button>
      </div>
      <div className="photo__stage">
        <div
          ref={trackRef}
          className={`photo__track${enlarged ? " photo__track--enlarged" : ""}`}
          // Not on the slides: browsers snap to a focused slide, so the next swipe
          // would skip a photo.
          tabIndex={0}
          onScroll={onScroll}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onDragStart={(event) => event.preventDefault()}
          onClick={onClick}
        >
          {shots.map((item) => (
            <div key={item.id} className="photo__slide" dir="ltr">
              <ShotImage
                shot={item}
                alt={item.number ? `${labels.shotAlt} ${item.number}` : labels.contactSheet}
              />
            </div>
          ))}
        </div>
        {shots.length > 1 && (
          <>
            <button
              type="button"
              className="round photo__step photo__step--previous"
              onClick={() => step(-1)}
              disabled={index === 0}
              title={labels.previousPhoto}
              aria-label={labels.previousPhoto}
            >
              <Icon name="previous" />
            </button>
            <button
              type="button"
              className="round photo__step photo__step--next"
              onClick={() => step(1)}
              disabled={index === shots.length - 1}
              title={labels.nextPhoto}
              aria-label={labels.nextPhoto}
            >
              <Icon name="next" />
            </button>
          </>
        )}
        {children}
      </div>
      <div className="photo__actions">
        <button type="button" className="btn btn--primary" onClick={() => onSave(shot)}>
          <Icon name="save" size={20} /> {labels.savePhoto}
        </button>
        {canShare && (
          <button type="button" className="btn" onClick={() => onShare(shot)}>
            <Icon name="share" size={20} /> {labels.share}
          </button>
        )}
        {onRemove && (
          <button type="button" className="btn" onClick={() => onRemove(shot)}>
            <Icon name="trash" size={20} /> {labels.deleteShot}
          </button>
        )}
      </div>
    </dialog>
  );
}
