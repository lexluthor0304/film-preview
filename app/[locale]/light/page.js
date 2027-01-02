import LightPage from "@/components/LightPage";
import { getLightContent } from "@/lib/light-content";
import { requireTranslatedLocale } from "@/lib/localized-routing";
import { buildMetadata } from "@/lib/seo";

export async function generateMetadata({ params }) {
  const locale = await requireTranslatedLocale(params);
  const { metaTitle, metaDescription } = getLightContent(locale);
  return buildMetadata({ title: metaTitle, description: metaDescription, path: "/light", locale });
}

export default async function LocalizedLightPage({ params }) {
  return <LightPage locale={await requireTranslatedLocale(params)} />;
}
