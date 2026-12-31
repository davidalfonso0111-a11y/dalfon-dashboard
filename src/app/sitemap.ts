import type { MetadataRoute } from "next";
import { DEFAULT_LANG, href, LANGS, PAGES, type Page } from "@/lib/digital/i18n/routes";
import { SITE_ORIGIN } from "@/lib/digital/seo";

const languages = (page: Page) => ({
  ...Object.fromEntries(LANGS.map((lang) => [lang, SITE_ORIGIN + href(lang, page)])),
  "x-default": SITE_ORIGIN + href(DEFAULT_LANG, page),
});

/** Alle publieke pagina's in alle talen, voor Google. Volgt vanzelf uit de adressen in i18n/routes.ts. */
export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.flatMap((page) =>
    LANGS.map((lang) => ({ url: SITE_ORIGIN + href(lang, page), alternates: { languages: languages(page) } })),
  );
}
