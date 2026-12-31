// Keeps the screen on until the returned function is called. The system drops
// the lock whenever the page is hidden, so it is requested again on return.
// `onChange` hears whether the screen will really stay on: battery saver and
// older browsers refuse.
export function keepScreenAwake(onChange = () => {}) {
  let lock = null;
  let released = false;

  const acquire = async () => {
    try {
      const next = await navigator.wakeLock.request("screen");
      if (released) {
        next.release().catch(() => {});
        return;
      }
      lock = next;
      onChange(true);
    } catch {
      if (!released) onChange(false);
    }
  };
  const onVisibility = () => {
    if (!document.hidden) acquire();
  };

  document.addEventListener("visibilitychange", onVisibility);
  acquire();

  return () => {
    released = true;
    document.removeEventListener("visibilitychange", onVisibility);
    lock?.release().catch(() => {});
  };
}
