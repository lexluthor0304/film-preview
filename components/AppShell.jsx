import { SerwistProvider } from "@serwist/next/react";
import AdSense from "@/components/AdSense";
import GoogleAnalytics from "@/components/GoogleAnalytics";
import JsonLd from "@/components/JsonLd";
import OutboundClicks from "@/components/OutboundClicks";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { getDictionary, getLocaleDir } from "@/lib/i18n";
import { buildOrganizationSchema, buildWebsiteSchema } from "@/lib/schema";
import { siteConfig } from "@/lib/site-config";

export const viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f3f4f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0f100f" },
  ],
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function AppShell({ children, locale }) {
  const { gaTrackingId, adsenseClient } = siteConfig.analytics;
  const dictionary = getDictionary(locale);

  return (
    <html lang={dictionary.htmlLang} dir={getLocaleDir(locale)}>
      {/* eslint-disable-next-line @next/next/no-head-element -- root layout, moved out of app/ */}
      <head>
        {/* iOS PWA meta tags — required for Apple devices to treat this as a PWA */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-title" content={siteConfig.name} />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />

        <JsonLd data={buildOrganizationSchema()} />
        <JsonLd data={buildWebsiteSchema(locale)} />
      </head>
      <body>
        <SerwistProvider>
          <SiteHeader locale={locale} />
          <main>{children}</main>
          <SiteFooter locale={locale} />
        </SerwistProvider>

        <OutboundClicks />
        {gaTrackingId && <GoogleAnalytics trackingId={gaTrackingId} />}

        {adsenseClient && <AdSense client={adsenseClient} />}
      </body>
    </html>
  );
}
