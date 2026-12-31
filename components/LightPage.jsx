import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import LightTable from "@/components/LightTable";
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

const NEGATIVE = { sky: "#8a4720", back: "#a45c3e", front: "#8e4c48", sun: "#3f2a20" };
const POSITIVE = { sky: "#5aa0d8", back: "#4a6b57", front: "#6f9a45", sun: "#ffe9a8" };
const FRAMES = [20, 98, 176, 254, 332];

function Frame({ x, colors }) {
  return (
    <g transform={`translate(${x} 68)`}>
      <rect width="72" height="34" fill={colors.sky} />
      <circle cx="32" cy="9" r="5" fill={colors.sun} />
      <path d="M0 26 16 11 30 24 48 8 72 27V34H0Z" fill={colors.back} />
      <path d="M0 29 26 20 50 28 72 22V34H0Z" fill={colors.front} />
    </g>
  );
}

// A strip of negatives on a white screen, and a phone that shows it as photos.
function SetupDrawing() {
  return (
    <svg className="light__drawing" viewBox="0 0 424 170" aria-hidden="true">
      <rect x="8" y="55" width="408" height="60" fill="#e39a62" />
      {Array.from({ length: 29 }, (_, i) => (
        <g key={i} fill="#fff">
          <rect x={14 + i * 14} y="58.5" width="7" height="6" rx="1.5" />
          <rect x={14 + i * 14} y="105.5" width="7" height="6" rx="1.5" />
        </g>
      ))}
      {FRAMES.map((x) => (
        <Frame key={x} x={x} colors={NEGATIVE} />
      ))}
      <rect x="150" y="6" width="124" height="158" rx="15" fill="#1a1a1a" />
      <svg x="157" y="14" width="110" height="142" viewBox="157 14 110 142">
        <rect x="157" y="14" width="110" height="142" fill="#000" />
        {FRAMES.map((x) => (
          <Frame key={x} x={x} colors={POSITIVE} />
        ))}
        <circle cx="212" cy="140" r="7" fill="#c1432b" stroke="#fff" strokeWidth="1.5" />
      </svg>
    </svg>
  );
}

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
            <SetupDrawing />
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
      </article>
    </>
  );
}
