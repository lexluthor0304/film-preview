// Cameras deliver 30 pictures a second or fewer, while screens refresh 60 to 120
// times. Drawing the same picture again only warms the phone.

const SILENCE_MS = 250;

// Returns a function that tells whether the video shows a new picture since the
// last call. If the browser can't announce pictures, or stops doing so, the answer
// is yes: a needless drawing is better than a picture that stands still.
export function watchPictures(video) {
  let isNew = true;
  let announcedAt = -Infinity;
  const onPicture = () => {
    isNew = true;
    announcedAt = performance.now();
    video.requestVideoFrameCallback(onPicture);
  };
  video.requestVideoFrameCallback?.(onPicture);
  return () => {
    const silent = performance.now() - announcedAt > SILENCE_MS;
    const answer = isNew || (silent && !video.paused);
    isNew = false;
    return answer;
  };
}
