import LightPage from "@/components/LightPage";
import { getLightContent } from "@/lib/light-content";
import { buildMetadata } from "@/lib/seo";

const { metaTitle, metaDescription } = getLightContent("en");

export const metadata = buildMetadata({
  title: metaTitle,
  description: metaDescription,
  path: "/light",
});

export default function EnglishLightPage() {
  return <LightPage />;
}
