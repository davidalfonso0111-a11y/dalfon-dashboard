import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ACCENTS, otherTheme, parseAccent, parseTheme } from "../src/lib/appearance";

describe("uiterlijk-keuzes", () => {
  it("valt bij onbekende of ontbrekende waarden terug op donker en Dalfon-blauw", () => {
    expect(parseTheme(undefined)).toBe("dark");
    expect(parseTheme("<script>")).toBe("dark");
    expect(parseTheme("light")).toBe("light");
    expect(parseAccent(null)).toBe("dalfon");
    expect(parseAccent("rood; background:url(x)")).toBe("dalfon");
    expect(parseAccent("pink")).toBe("pink");
  });

  it("wisselt tussen donker en licht", () => {
    expect(otherTheme("dark")).toBe("light");
    expect(otherTheme("light")).toBe("dark");
  });
});

/** Contrast volgens WCAG: tekst moet minstens 4,5 : 1 halen. */
function luminance(hex: string) {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = v.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const css = readFileSync(join(__dirname, "..", "src", "app", "globals.css"), "utf8");

function tokens(block: string) {
  return Object.fromEntries(
    [...block.matchAll(/--color-([a-z-]+):\s*(#[0-9a-fA-F]{6})/g)].map((m) => [m[1], m[2]]),
  );
}

const dark = tokens(css.slice(css.indexOf("@theme"), css.indexOf("}", css.indexOf("@theme"))));
const lightStart = css.indexOf('html[data-theme="light"] {');
const light = { ...dark, ...tokens(css.slice(lightStart, css.indexOf("}", lightStart))) };

describe("leesbaarheid (contrast)", () => {
  for (const [name, t] of [["donker", dark], ["licht", light]] as const) {
    it(`${name}: gewone tekst en statuskleuren halen 4,5 : 1 op de panelen`, () => {
      for (const bg of [t.ink, t.panel, t.raised]) {
        expect(contrast(t.text, bg), `text op ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.muted, bg), `muted op ${bg}`).toBeGreaterThanOrEqual(4.5);
        // "faint" is bijtekst (tellers, uitleg): minstens 3 : 1.
        expect(contrast(t.faint, bg), `faint op ${bg}`).toBeGreaterThanOrEqual(3);
        expect(contrast(t.ok, bg), `ok op ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.bad, bg), `bad op ${bg}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.warn, bg), `warn op ${bg}`).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrast(t["bad-text"], t.panel)).toBeGreaterThanOrEqual(4.5);
    });
  }

  for (const a of ACCENTS) {
    for (const mode of ["dark", "light"] as const) {
      it(`accent ${a.id} (${mode}): knop en accenttekst blijven leesbaar`, () => {
        const re =
          mode === "dark"
            ? new RegExp(`\\n\\[data-accent="${a.id}"\\] \\{([^}]*)\\}`)
            : new RegExp(`html\\[data-theme="light"\\] \\[data-accent="${a.id}"\\] \\{([^}]*)\\}`);
        const m = css.match(re);
        expect(m, "accent niet gevonden").not.toBeNull();
        const t = { ...(mode === "dark" ? dark : light), ...tokens(m![1]) };
        expect(contrast(t["accent-ink"], t.accent), "tekst op knop").toBeGreaterThanOrEqual(4.5);
        expect(contrast(t["accent-ink"], t["accent-hover"]), "tekst op knop (hover)").toBeGreaterThanOrEqual(4.5);
        // Accent als vlak of rand (knop, focus, balk): minstens 3 : 1 (WCAG 1.4.11).
        // Accent als tekst gebruikt "accent-soft", een lichtere tint die op donker altijd leesbaar is.
        expect(contrast(t.accent, t.panel), "accent op paneel").toBeGreaterThanOrEqual(3);
        expect(contrast(t.accent, t.ink), "accent op achtergrond").toBeGreaterThanOrEqual(3);
      });
    }
  }
});
