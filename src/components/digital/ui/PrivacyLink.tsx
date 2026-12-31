"use client";

import { href } from "@/lib/digital/i18n/routes";
import { useSite } from "@/lib/digital/i18n/useSite";

/** Link naar de privacyverklaring bij een formulier. Opent apart, zodat ingevulde velden blijven staan. */
export function PrivacyLink() {
  const { lang, ui } = useSite();
  return (
    <a href={href(lang, "privacy")} target="_blank" className="text-dd-soft underline underline-offset-4 transition-colors hover:text-dd-cyan">
      {ui.privacy}
    </a>
  );
}
