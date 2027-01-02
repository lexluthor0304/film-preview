import { defaultLocale } from "@/lib/i18n";
import { converterUrl } from "@/lib/partner-links";

export default function NegativeConverterCta({
  locale = defaultLocale,
  eyebrow,
  title,
  text,
  linkText,
}) {
  return (
    <aside className="negative-converter-cta" aria-label={title} data-placement="article">
      <div className="negative-converter-cta__copy">
        {eyebrow && <p className="negative-converter-cta__eyebrow">{eyebrow}</p>}
        <h2>{title}</h2>
        <p>{text}</p>
      </div>
      <a className="btn btn--primary" href={converterUrl(locale)} target="_blank" rel="noopener">
        {linkText}
      </a>
    </aside>
  );
}
