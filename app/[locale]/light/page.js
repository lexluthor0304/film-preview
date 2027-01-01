import LightPage from "@/components/LightPage";
import { getLightContent } from "@/lib/light-content";
import { requireTranslatedLocale } from "@/lib/localized-routing";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }) {
  const locale = await requireTranslatedLocale(params);
  const { metaTitle, metaDescription } = getLightContent(locale);
  return buildMetadata({ title: metaTitle, description: metaDescription, path: "/light", locale });
}

// Browsers tint their bars with this; dark bars would frame the light.
export const viewport = { themeColor: "#ffffff" };

export default async function LocalizedLightPage({ params }) {
  return <LightPage locale={await requireTranslatedLocale(params)} />;
}
