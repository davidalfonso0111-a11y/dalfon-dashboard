import type { Metadata } from "next";

/** Titel, omschrijving en deelkaart voor een pagina van de publieke site. */
export function pageMetadata(title: string, description: string): Metadata {
  return {
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    openGraph: { title, description, type: "website", locale: "nl_BE", siteName: "DALFON Digital Technologies" },
    twitter: { card: "summary_large_image", title, description },
  };
}
