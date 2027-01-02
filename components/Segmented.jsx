import { useId } from "react";

// A few closely related choices side by side, one of which is in force.
// `options` are [value, text] or [value, text, small print].
export default function Segmented({ label, value, options, onChange }) {
  const name = useId();

  return (
    <fieldset className="segmented">
      <legend>{label}</legend>
      <div className="segmented__track">
        {options.map(([key, text, note]) => (
          <label key={key}>
            <input
              type="radio"
              name={name}
              value={key}
              checked={key === value}
              onChange={() => onChange(key)}
            />
            <span>
              {text}
              {note && <small>{note}</small>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
