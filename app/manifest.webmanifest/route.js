import { defaultLocale } from "@/lib/i18n";
import { webManifestResponse } from "@/lib/web-manifest";

export const dynamic = "force-static";

export function GET() {
  return webManifestResponse(defaultLocale);
}
