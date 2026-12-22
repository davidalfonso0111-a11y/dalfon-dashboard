import type { Metadata } from "next";
import { headers } from "next/headers";
import { PAGE_TEXT } from "./i18n/pages";
import { DEFAULT_LANG, href, isService, LANGS, type Lang, type Page } from "./i18n/routes";
import { UI } from "./i18n/ui";

const NAME = "DALFON Digital Technologies";
const ogLocale = (lang: Lang) => UI[lang].locale.replace("-", "_");

/** Titel, omschrijving, deelkaart en de verwijzingen naar dezelfde pagina in de andere talen. */
export async function pageMetadata(lang: Lang, page: Page): Promise<Metadata> {
  const t = PAGE_TEXT[lang];
  const [short, description] = isService(page) ? [UI[lang].services[page], t.services[page].meta] : t.meta[page];
  const title = page === "home" ? short : `${short} · ${NAME}`;
  const url = href(lang, page);
  return {
    metadataBase: new URL(`https://${(await headers()).get("host") ?? "localhost"}`),
    title: { absolute: title },
    description,
    robots: { index: true, follow: true },
    alternates: {
      canonical: url,
      languages: { ...Object.fromEntries(LANGS.map((l) => [l, href(l, page)])), "x-default": href(DEFAULT_LANG, page) },
    },
    openGraph: {
      title,
      description,
      url,
      type: "website",
      locale: ogLocale(lang),
      alternateLocale: LANGS.filter((l) => l !== lang).map(ogLocale),
      siteName: NAME,
    },
    twitter: { card: "summary_large_image", title, description },
  };
}
