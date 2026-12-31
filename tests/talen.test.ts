import { describe, expect, it } from "vitest";
import flowsJson from "../src/components/digital/assistant/flows.json";
import type { Flows } from "../src/lib/digital/assistant";
import { PAGE_TEXT } from "../src/lib/digital/i18n/pages";
import { contactHref, href, isActive, LANGS, PAGES, parsePath, SERVICE_IDS } from "../src/lib/digital/i18n/routes";
import { UI } from "../src/lib/digital/i18n/ui";

/** Alle teksten met hun pad, zodat een lege tekst meteen te vinden is. */
function texts(v: unknown, path = ""): [string, string][] {
  if (typeof v === "string") return [[path, v]];
  if (typeof v === "function") return [[path, String(v("Naam"))]];
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => texts(x, `${path}.${k}`));
  return [];
}

describe("talen: adressen", () => {
  it("Engels is de standaard en heeft geen taal in het adres", () => {
    expect(parsePath("/")).toEqual({ lang: "en", page: "home" });
    expect(href("en", "home")).toBe("/digital");
    expect(href("fr", "automation")).toBe("/digital/fr/services/automation");
    expect(contactHref("de", "app")).toBe("/digital/de/contact?service=app");
  });
  it("elk adres is uniek en leidt terug naar dezelfde taal en pagina", () => {
    const all = LANGS.flatMap((lang) => PAGES.map((page) => ({ lang, page, path: href(lang, page) })));
    expect(new Set(all.map((a) => a.path)).size).toBe(LANGS.length * PAGES.length);
    for (const { lang, page, path } of all) {
      expect(parsePath(path)).toEqual({ lang, page });
      expect(parsePath(`${path}/`)).toEqual({ lang, page });
    }
  });
  it("kent geen andere adressen", () => {
    for (const p of ["/digital/it", "/digital/en", "/digital/nl/diensten", "/digital/services/iets", "/trading"]) expect(parsePath(p).page).toBeNull();
  });
  it("een dienst hoort in het menu bij diensten", () => {
    expect(isActive("services", "chatbot")).toBe(true);
    expect(isActive("home", "chatbot")).toBe(false);
  });
});

describe("talen: teksten", () => {
  const dutch = texts(UI.nl).filter(([k]) => !k.startsWith(".ai.flow"));
  it.each(LANGS)("%s is volledig", (lang) => {
    const ui = texts(UI[lang]);
    const pages = texts(PAGE_TEXT[lang]);
    expect(ui.filter(([k]) => !k.startsWith(".ai.flow")).map(([k]) => k)).toEqual(dutch.map(([k]) => k));
    expect(pages.map(([k]) => k)).toEqual(texts(PAGE_TEXT.nl).map(([k]) => k));
    expect([...ui, ...pages].filter(([, t]) => !t.trim())).toEqual([]);
  });
  it.each(LANGS.filter((l) => l !== "nl"))("%s vertaalt elke vraag en knop van de assistent", (lang) => {
    const flow = UI[lang].ai.flow;
    for (const n of (flowsJson as Flows).nodes) expect([n.id, flow[n.id]?.options.length]).toEqual([n.id, n.options.length]);
  });
  it.each(LANGS)("%s heeft omschrijvingen die in Google passen", (lang) => {
    const t = PAGE_TEXT[lang];
    for (const d of [...Object.values(t.meta).map((m) => m[1]), ...SERVICE_IDS.map((id) => t.services[id].meta)]) expect(d.length, d).toBeLessThan(170);
  });
  it.each(LANGS)("%s: elke link in de privacyverklaring is geldig", (lang) => {
    const all = texts(PAGE_TEXT[lang].privacy).map(([, t]) => t).join("\n");
    const links = [...all.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)].map((m) => m[1]);
    expect(links).toHaveLength(5);
    for (const l of links) expect(l).toMatch(/^(https:\/\/|mailto:dalfondigital@gmail\.com$|tel:\+32456893959$)\S*$/);
    expect(all.replace(/\[[^\]]+\]\([^)]+\)/g, "")).not.toMatch(/[[\]]|\]\(/);
  });
  it.each(LANGS)("%s: de opstartreeks eindigt drie keer op OK", (lang) => {
    expect(UI[lang].intro.boot.filter((l) => l.endsWith(" OK"))).toHaveLength(3);
  });
});
