"use client";

import { useEffect } from "react";
import { trackEvent } from "@/lib/analytics";
import { partnerOf } from "@/lib/partner-links";

// Counts clicks on links to our other sites from one place, so that links inside
// articles are included. `data-placement` on a link or around it says where it was.
export default function OutboundClicks() {
  useEffect(() => {
    const onClick = (event) => {
      const link = event.target.closest?.("a[href]");
      const destination = link && partnerOf(link.href);
      if (!destination) return;
      const placement = link.closest("[data-placement]")?.dataset.placement ?? "text";
      trackEvent("partner_click", { destination, placement });
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  return null;
}
