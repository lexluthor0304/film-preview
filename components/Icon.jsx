// Line icons drawn for this site on a 24 px grid. Apple's SF Symbols look right
// here but may only be used in apps for Apple's own platforms.
const SHAPES = {
  close: <path d="M6 6l12 12M18 6 6 18" />,
  expand: <path d="M14.5 4.5h5v5M19.5 4.5 14 10M9.5 19.5h-5v-5M4.5 19.5 10 14" />,
  collapse: <path d="M14 5v5h5M14 10l5.5-5.5M10 19v-5H5M10 14l-5.5 5.5" />,
  dropper: (
    <path d="M12 6l6 6M13.8 7.8l2.6-2.6a2.12 2.12 0 0 1 3 3l-2.6 2.6M12.8 8.2l-6.6 6.6a2 2 0 0 0-.5 1L5 19l3.2-.7a2 2 0 0 0 1-.5l6.6-6.6" />
  ),
  pause: <path d="M9 6v12M15 6v12" strokeWidth="2.4" />,
  play: <path d="M8.5 6v12a.6.6 0 0 0 .9.5l9.4-6a.6.6 0 0 0 0-1l-9.4-6a.6.6 0 0 0-.9.5Z" />,
  auto: (
    <path d="M4 8.5v-2A2.5 2.5 0 0 1 6.5 4h2M15.5 4h2A2.5 2.5 0 0 1 20 6.5v2M20 15.5v2a2.5 2.5 0 0 1-2.5 2.5h-2M8.5 20h-2A2.5 2.5 0 0 1 4 17.5v-2M9 15.5 12 8l3 7.5M10 13h4" />
  ),
  adjust: (
    <>
      <path d="M4 8h8M17 8h3M4 16h3M12 16h8" />
      <circle cx="14.5" cy="8" r="2.4" />
      <circle cx="9.5" cy="16" r="2.4" />
    </>
  ),
  rotate: <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.3M20 4.5v4.8h-4.8" />,
  mirror: (
    <>
      <path d="M12 4v16" strokeDasharray="1.6 3" />
      <path d="M8.8 7.5v9H3.5ZM15.2 7.5v9h5.3Z" />
    </>
  ),
  zoomIn: (
    <>
      <circle cx="10.5" cy="10.5" r="6.2" />
      <path d="m15.2 15.2 4.8 4.8M10.5 8v5M8 10.5h5" />
    </>
  ),
  zoomOut: (
    <>
      <circle cx="10.5" cy="10.5" r="6.2" />
      <path d="m15.2 15.2 4.8 4.8M8 10.5h5" />
    </>
  ),
  save: <path d="M12 4v11M7.8 11l4.2 4.2 4.2-4.2M5 19.5h14" />,
  share: (
    <path d="M12 14.5V3.6M8.3 7.1 12 3.4l3.7 3.7M8 10H6.5A1.5 1.5 0 0 0 5 11.5v7A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5v-7a1.5 1.5 0 0 0-1.5-1.5H16" />
  ),
  trash: (
    <path d="M4.5 7h15M9.5 7V5.5A1.5 1.5 0 0 1 11 4h2a1.5 1.5 0 0 1 1.5 1.5V7M6.5 7l.8 11.6A1.5 1.5 0 0 0 8.8 20h6.4a1.5 1.5 0 0 0 1.5-1.4L17.5 7M10.3 10.8v5.4M13.7 10.8v5.4" />
  ),
  previous: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  next: <path d="M9.5 5.5 16 12l-6.5 6.5" />,
  external: <path d="M7.5 16.5l9-9M9 7.5h7.5V15" />,
  reset: <path d="M4.8 12a7.2 7.2 0 1 0 2.1-5.1L4.5 9.3M4.5 4.7v4.6h4.6" />,
  more: <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth="3" />,
  // For the links that lead on from here.
  convert: (
    <path d="M5 4.5h9A1.5 1.5 0 0 1 15.5 6v6a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 12V6A1.5 1.5 0 0 1 5 4.5ZM8.5 16.5V18a1.5 1.5 0 0 0 1.5 1.5h9a1.5 1.5 0 0 0 1.5-1.5v-6a1.5 1.5 0 0 0-1.5-1.5h-.5" />
  ),
  mail: <path d="M5 6h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 6ZM4 7.2l8 6 8-6" />,
  roll: (
    <path d="M7.5 5.5V4h3.5v1.5M4.5 5.5H14V19H4.5ZM14 8h6.5v8.5H14M16.3 10.2h.01M18.7 10.2h.01M16.3 14.3h.01M18.7 14.3h.01" />
  ),
};

export default function Icon({ name, size = 24 }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      {SHAPES[name]}
    </svg>
  );
}
