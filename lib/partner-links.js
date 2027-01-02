import { defaultLocale } from "./i18n.js";
import { siteConfig } from "./site-config.js";

// The languages each site speaks; every other visitor gets the English pages.
const SHOP_LOCALES = ["ja", "zh"];
const CONVERTER_LOCALES = ["zh", "es", "fr", "vi", "id", "ja", "hi"];

// `placement` says where on this site the link stood, so that the shop's own
// statistics can tell the links apart.
export function shopUrl(locale = defaultLocale, path = "", placement = "site") {
  const url = new URL(siteConfig.publisher.shopUrl);
  url.pathname = `/${SHOP_LOCALES.includes(locale) ? locale : "en"}${path}`;
  url.search = new URLSearchParams({
    utm_source: "negativeviewer",
    utm_medium: "referral",
    utm_campaign: placement,
  });
  return url.href;
}

export function converterUrl(locale = defaultLocale) {
  const path = CONVERTER_LOCALES.includes(locale) ? `/${locale}/` : "/";
  return new URL(path, siteConfig.negativeConverterUrl).href;
}

// The same page in the visitor's language, for links that are kept in the texts.
export function localizedPartnerUrl(href, locale, placement) {
  const partner = partnerOf(href);
  if (partner === "shop") return shopUrl(locale, "", placement);
  return partner === "converter" ? converterUrl(locale) : href;
}

// Which of our sites a link leads to, for counting clicks. Null for the others.
export function partnerOf(href) {
  if (href.startsWith(siteConfig.publisher.shopUrl)) return "shop";
  if (href.startsWith(siteConfig.negativeConverterUrl)) return "converter";
  return null;
}
