import { localizedPath } from "@/lib/i18n";

// A plain link on purpose. It loads the page afresh, without the ads the
// current page may already have placed on screen: over the light they would
// cast their shape on the film.
export default function LightPageLink({ locale, children }) {
  return <a href={localizedPath("/light", locale)}>{children}</a>;
}
