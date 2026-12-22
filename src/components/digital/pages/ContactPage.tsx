import type { Lang } from "@/lib/digital/i18n/routes";
import { Contact } from "../sections/Contact";

export function ContactPage({ lang }: { lang: Lang }) {
  return (
    <main id="content" className="dd-page relative">
      <Contact lang={lang} />
    </main>
  );
}
