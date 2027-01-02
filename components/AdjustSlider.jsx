import { useRef } from "react";
import Icon from "@/components/Icon";

// A slider of the adjustment panel. Once it has been moved, its value becomes a
// button that takes it back to where it started. With `tones` its track is a step
// wedge, the grey scale that exposures are judged by in the darkroom.
export default function AdjustSlider({
  label,
  value,
  initial,
  text,
  resetLabel,
  onChange,
  tones = false,
  ...range
}) {
  const inputRef = useRef(null);
  const reset = () => {
    onChange(initial);
    inputRef.current.focus(); // the button is about to disappear
  };

  return (
    <div className={`viewer__slider${tones ? " viewer__slider--tones" : ""}`}>
      <label>
        <span>{label}</span>
        <input
          ref={inputRef}
          type="range"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          style={{ "--at": `${((value - range.min) / (range.max - range.min)) * 100}%` }}
          {...range}
        />
      </label>
      {value === initial ? (
        <output dir="ltr">{text}</output>
      ) : (
        <button
          type="button"
          dir="ltr"
          onClick={reset}
          title={`${resetLabel}: ${label}`}
          aria-label={`${resetLabel}: ${label} ${text}`}
        >
          {text} <Icon name="reset" size={14} />
        </button>
      )}
    </div>
  );
}
