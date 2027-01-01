import LightPage from "@/components/LightPage";
import { getLightContent } from "@/lib/light-content";
import { buildMetadata } from "@/lib/seo";

const { metaTitle, metaDescription } = getLightContent("en");

export const metadata = buildMetadata({
  title: metaTitle,
  description: metaDescription,
  path: "/light",
});

// Browsers tint their bars with this; dark bars would frame the light.
export const viewport = { themeColor: "#ffffff" };

export default function EnglishLightPage() {
  return <LightPage />;
}
