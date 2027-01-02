import { getDictionary, getLocaleDir, localizedPath } from "./i18n.js";
import { siteConfig } from "./site-config.js";

// Every language has its own manifest, so that the app opens in the language it
// was installed from.
export function buildWebManifest(locale) {
  const { htmlLang, site, footer } = getDictionary(locale);
  return {
    // The same in every language, because it is one app. Browsers gave this id to
    // apps installed before the manifest had one.
    id: "/",
    // Not translated: a new name makes browsers ask people to confirm the change.
    name: `${siteConfig.name} — Free Film Negative Converter`,
    short_name: siteConfig.name,
    description: site.description,
    lang: htmlLang,
    dir: getLocaleDir(locale),
    start_url: localizedPath("/", locale),
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    orientation: "any",
    background_color: "#0f100f",
    theme_color: "#0f100f",
    categories: ["photo", "utilities", "productivity"],
    icons: [
      { src: "/logo192.png", sizes: "192x192", type: "image/png" },
      { src: "/logo512.png", sizes: "512x512", type: "image/png" },
      // Android cuts icons into its own shapes; this one leaves room for that.
      { src: "/logo-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    screenshots: [
      {
        src: siteConfig.defaultOgImagePath,
        sizes: "1600x900",
        type: "image/jpeg",
        form_factor: "wide",
        label: site.titleSuffix,
      },
    ],
    shortcuts: [
      { name: footer.light, url: localizedPath("/light", locale) },
      { name: footer.howToUse, url: localizedPath("/how-to-use", locale) },
      { name: footer.faq, url: localizedPath("/faq", locale) },
    ],
  };
}

export function webManifestResponse(locale) {
  return Response.json(buildWebManifest(locale), {
    headers: { "Content-Type": "application/manifest+json" },
  });
}
