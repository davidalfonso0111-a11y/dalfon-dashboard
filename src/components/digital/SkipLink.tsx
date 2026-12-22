"use client";

import { useSite } from "@/lib/digital/i18n/useSite";

/** Voor wie met het toetsenbord werkt: meteen naar de inhoud. */
export function SkipLink() {
  return (
    <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-md focus:bg-dd-cyan focus:px-4 focus:py-2 focus:text-dd-bg">
      {useSite().ui.skip}
    </a>
  );
}
