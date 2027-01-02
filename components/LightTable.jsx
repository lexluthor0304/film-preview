"use client";

import { useEffect, useRef, useState } from "react";
import Icon from "@/components/Icon";
import { trackEvent } from "@/lib/analytics";
import { useThemeColor } from "@/lib/theme-color";
import { keepScreenAwake } from "@/lib/wake-lock";

// A white panel that grows to fill the screen and keeps it on, to light film
// from behind. While lit it reacts to nothing but its own button, because the
// fingers holding the film rest on the screen.
export default function LightTable({ labels, children }) {
  const panelRef = useRef(null);
  const buttonRef = useRef(null); // whichever button is showing
  const usedRef = useRef(false);
  const litRef = useRef(false);
  const [lit, setLit] = useState(false);
  const [staysOn, setStaysOn] = useState(true);
  useThemeColor(lit && "#ffffff");

  const turnOn = () => {
    litRef.current = true;
    setLit(true);
    trackEvent("light_table_start");
    // iPhones can't put a page element in fullscreen; there the panel covers
    // the page instead.
    panelRef.current
      .requestFullscreen?.({ navigationUI: "hide" })
      .then(() => {
        if (!litRef.current) document.exitFullscreen().catch(() => {});
      })
      .catch(() => {});
  };

  const turnOff = () => {
    litRef.current = false;
    setLit(false);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  };

  // Turning the light on or off swaps the buttons; keep the keyboard focus.
  useEffect(() => {
    if (lit || usedRef.current) buttonRef.current.focus({ preventScroll: true });
    usedRef.current ||= lit;
  }, [lit]);

  useEffect(() => {
    if (!lit) return;
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const letScreenSleep = keepScreenAwake(setStaysOn);
    // The browser's own ways out of fullscreen turn the light off too.
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) turnOff();
    };
    const onKeyDown = (event) => {
      if (event.key === "Escape") turnOff();
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = overflow;
      letScreenSleep();
      document.removeEventListener("fullscreenchange", onFullscreenChange);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [lit]);

  return (
    <div ref={panelRef} className={`light${lit ? " light--on" : ""}`}>
      {lit ? (
        <>
          <button ref={buttonRef} type="button" onClick={turnOff} className="light__stop">
            <Icon name="close" size={18} /> {labels.stop}
          </button>
          <p
            key={String(staysOn)}
            className={`light__hint${staysOn ? "" : " light__hint--warning"}`}
            role="status"
          >
            {staysOn ? labels.hint : labels.sleepWarning}
          </p>
        </>
      ) : (
        <>
          {children}
          <button
            ref={buttonRef}
            type="button"
            onClick={turnOn}
            className="btn btn--primary light__start"
          >
            {labels.start}
          </button>
          <p className="light__note">{labels.startNote}</p>
        </>
      )}
    </div>
  );
}
