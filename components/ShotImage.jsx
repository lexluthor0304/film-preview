import { useEffect, useRef, useState } from "react";

// Shows a small thumbnail first; the full image takes over only while it is on
// screen. A whole roll would otherwise be held in memory at once, and a
// long-press must still save the photo at full size.
export default function ShotImage({ shot, alt }) {
  const imgRef = useRef(null);
  const [src, setSrc] = useState(null);

  useEffect(() => {
    const thumbUrl = URL.createObjectURL(shot.thumb);
    let fullUrl = null;
    setSrc(thumbUrl);
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        fullUrl ??= URL.createObjectURL(shot.blob);
        setSrc(fullUrl);
      } else if (fullUrl) {
        setSrc(thumbUrl);
        URL.revokeObjectURL(fullUrl);
        fullUrl = null;
      }
    });
    observer.observe(imgRef.current);
    return () => {
      observer.disconnect();
      URL.revokeObjectURL(thumbUrl);
      if (fullUrl) URL.revokeObjectURL(fullUrl);
    };
  }, [shot]);

  // Object URLs are session-local blobs; next/image adds nothing.
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={imgRef} src={src ?? undefined} alt={alt} />;
}
