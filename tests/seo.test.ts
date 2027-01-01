import { describe, expect, it } from "vitest";
import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";
import { MENU_PATHS } from "../src/lib/auth-rules";
import { href, LANGS, PAGES } from "../src/lib/digital/i18n/routes";
import { pageMetadata } from "../src/lib/digital/metadata";
import { SITE_ORIGIN } from "../src/lib/digital/seo";

describe("vindbaar in Google", () => {
  const urls = sitemap().map((s) => s.url);
  it("de sitemap bevat elke publieke pagina in elke taal, en niets van het dashboard", () => {
    expect(urls).toHaveLength(LANGS.length * PAGES.length);
    expect(urls).toContain(`${SITE_ORIGIN}/digital/fr/contact`);
    expect(urls.every((u) => u.startsWith(`${SITE_ORIGIN}/digital`))).toBe(true);
    for (const p of MENU_PATHS) expect(urls).not.toContain(SITE_ORIGIN + p);
  });
  it("elke pagina noemt het vaste adres, zoals in de sitemap", () => {
    for (const lang of LANGS) for (const page of PAGES) {
      const m = pageMetadata(lang, page);
      expect(m.robots).toEqual({ index: true, follow: true });
      expect(new URL(m.metadataBase!).origin).toBe(SITE_ORIGIN);
      expect(m.alternates?.canonical).toBe(href(lang, page));
    }
  });
  it("robots.txt houdt de rest dicht", () => {
    expect(robots().rules).toMatchObject({ disallow: "/" });
    expect(robots().sitemap).toBe(`${SITE_ORIGIN}/sitemap.xml`);
  });
});
