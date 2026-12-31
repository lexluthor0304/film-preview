"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import VignetteOptOut from "@/components/VignetteOptOut";
import { stripLocalePrefix } from "@/lib/i18n";

export default function AdSense({ client }) {
  // /light is a lamp: an ad on it would throw its shape onto the film.
  if (stripLocalePrefix(usePathname() || "/") === "/light") return null;

  return (
    <>
      {/* Auto ads would otherwise serve full-screen vignettes, which the
          Ad Experience Report reports as a POPUP violation. */}
      <VignetteOptOut />
      <Script
        src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`}
        strategy="afterInteractive"
        crossOrigin="anonymous"
      />
    </>
  );
}
