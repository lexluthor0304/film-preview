import Link from "next/link";
import Icon from "@/components/Icon";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { defaultLocale, getDictionary, localizedPath } from "@/lib/i18n";
import { shopUrl } from "@/lib/partner-links";

export default function SiteHeader({ locale = defaultLocale }) {
  const dictionary = getDictionary(locale);
  const { nav } = dictionary;

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link
          href={localizedPath("/", locale)}
          className="site-header__brand"
          aria-label={nav.homeAria}
        >
          {/* Half negative, half photo, as on the app's icon. */}
          <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
            <rect width="26" height="26" rx="6" fill="#0c0d0c" />
            <path d="M3 5h10v16H3z" fill="#c98049" />
            <path d="M13 5h10v16H13z" fill="#7d827f" />
            <path d="M13 7.5a5.5 5.5 0 0 0 0 11z" fill="#3a1f12" />
            <path d="M13 7.5a5.5 5.5 0 0 1 0 11z" fill="#fbfbf8" />
          </svg>
          Negative Viewer
        </Link>
        <nav className="site-nav" aria-label={nav.primaryAria}>
          <Link href={localizedPath("/how-to-use", locale)}>{nav.howToUse}</Link>
          <Link href={localizedPath("/guides/film-negatives", locale)}>
            {nav.guides}
          </Link>
          <Link href={localizedPath("/faq", locale)}>{nav.faq}</Link>
          <a href={shopUrl(locale, "", "header")} target="_blank" data-placement="header" rel="noopener">
            {nav.shop} <Icon name="external" size={14} />
          </a>
          <Link href={localizedPath("/about", locale)}>{nav.about}</Link>
        </nav>
        <LanguageSwitcher
          currentLocale={locale}
          label={dictionary.languageLabel}
        />
      </div>
    </header>
  );
}
