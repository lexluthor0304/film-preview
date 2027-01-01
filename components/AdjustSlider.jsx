import { useRef } from "react";

// A slider of the adjustment panel. Once it has been moved, its value becomes a
// button that takes it back to where it started.
export default function AdjustSlider({ label, value, initial, text, resetLabel, onChange, ...range }) {
  const inputRef = useRef(null);
  const reset = () => {
    onChange(initial);
    inputRef.current.focus(); // the button is about to disappear
  };

  return (
    <div className="viewer__slider">
      <label>
        <span>{label}</span>
        <input
          ref={inputRef}
          type="range"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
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
          {text} <span aria-hidden="true">↺</span>
        </button>
      )}
    </div>
  );
}
