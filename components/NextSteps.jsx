import Icon from "@/components/Icon";
import { defaultLocale } from "@/lib/i18n";
import { getPartnerContent } from "@/lib/partner-content";
import { converterUrl, shopUrl } from "@/lib/partner-links";

// Where to go once a negative has been seen. `placement` names the page, for
// counting clicks.
export default function NextSteps({ locale = defaultLocale, placement }) {
  const content = getPartnerContent(locale);
  const steps = [
    { icon: "convert", copy: content.converter, href: converterUrl(locale) },
    { icon: "mail", copy: content.scan, href: shopUrl(locale, "/processing/scan-only", placement) },
    { icon: "roll", copy: content.shop, href: shopUrl(locale, "", placement) },
  ];

  return (
    <section className="next-steps" data-placement={placement} aria-labelledby="next-steps">
      <h2 id="next-steps">{content.title}</h2>
      <ul>
        {steps.map(({ icon, copy: [title, text], href }) => (
          <li key={icon}>
            <a href={href} target="_blank" rel="noopener">
              <Icon name={icon} size={28} />
              <span>
                <strong>{title}</strong>
                <span>{text}</span>
              </span>
              <Icon name="external" size={18} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
