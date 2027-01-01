import { translatedLocales } from "@/lib/i18n";
import { webManifestResponse } from "@/lib/web-manifest";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return translatedLocales.map((locale) => ({ locale }));
}

export async function GET(_request, { params }) {
  const { locale } = await params;
  return webManifestResponse(locale);
}
