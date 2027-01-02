import Link from "next/link";
import FilmOnLight from "@/components/FilmOnLight";
import JsonLd from "@/components/JsonLd";
import LightTable from "@/components/LightTable";
import NextSteps from "@/components/NextSteps";
import QrCode from "@/components/QrCode";
import { defaultLocale, localizedPath } from "@/lib/i18n";
import { getLightContent } from "@/lib/light-content";
import { buildFaqPageSchema, buildHowToSchema } from "@/lib/schema";
import { siteConfig } from "@/lib/site-config";

// On a preview deployment the code leads to that same deployment, so a change
// can be tried on a real phone before it is live.
const { VERCEL_ENV, VERCEL_BRANCH_URL } = process.env;
const origin =
  VERCEL_ENV === "preview" && VERCEL_BRANCH_URL ? `https://${VERCEL_BRANCH_URL}` : siteConfig.url;

function Address({ url }) {
  return <bdi dir="ltr">{url.replace(/^https:\/\/|\/$/g, "")}</bdi>;
}

export default function LightPage({ locale = defaultLocale }) {
  const content = getLightContent(locale);
  const viewerUrl = `${origin}${localizedPath("/", locale)}`;
  const lightUrl = `${origin}${localizedPath("/light", locale)}`;

  return (
    <>
      <JsonLd
        data={buildHowToSchema({
          title: content.title,
          description: content.metaDescription,
          path: "/light",
          locale,
          steps: content.steps,
        })}
      />
      <JsonLd data={buildFaqPageSchema({ faqs: content.faqs, path: "/light", locale })} />

      <article className="container section">
        <h1>{content.title}</h1>
        <p className="hero__lede">{content.lede}</p>

        <div className="light-setup">
          <LightTable
            labels={{
              start: content.start,
              startNote: content.startNote,
              stop: content.stop,
              hint: content.hint,
              sleepWarning: content.sleepWarning,
            }}
          >
            <FilmOnLight />
          </LightTable>
          <aside className="light-setup__viewer" aria-labelledby="light-viewer">
            <h2 id="light-viewer">{content.viewerTitle}</h2>
            <QrCode value={viewerUrl} label={viewerUrl} />
            <p>{content.viewerText}</p>
            <p>
              <Link href={localizedPath("/", locale)}>
                <Address url={viewerUrl} />
              </Link>
            </p>
          </aside>
        </div>
        <p className="light-setup__other">
          {content.otherScreen} <strong><Address url={lightUrl} /></strong>
        </p>

        <div className="prose">
          <h2>{content.stepsTitle}</h2>
          <ol className="steps">
            {content.steps.map((step, index) => (
              <li key={step.name} id={`step-${index + 1}`}>
                <h3>{step.name}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>

          <h2>{content.faqTitle}</h2>
          {content.faqs.map(({ q, a }) => (
            <div className="faq__item" key={q}>
              <h3 className="faq__q">{q}</h3>
              <p className="faq__a">{a}</p>
            </div>
          ))}
        </div>
        <NextSteps locale={locale} placement="light" />
      </article>
    </>
  );
}
