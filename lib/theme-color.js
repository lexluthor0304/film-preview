import { useEffect } from "react";

const wanted = [];

function apply() {
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    meta.dataset.page ??= meta.content;
    meta.content = wanted.at(-1)?.color ?? meta.dataset.page;
  }
}

// iPhones keep a bar on the screen even when something covers the whole page. This
// gives it the color of what is below, so that no bright edge stays in a dark room.
export function useThemeColor(color) {
  useEffect(() => {
    if (!color) return undefined;
    const entry = { color };
    wanted.push(entry);
    apply();
    return () => {
      wanted.splice(wanted.indexOf(entry), 1);
      apply();
    };
  }, [color]);
}
