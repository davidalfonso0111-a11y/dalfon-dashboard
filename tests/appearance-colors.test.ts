import { describe, expect, it } from "vitest";
import {
  BACKGROUNDS,
  DEFAULT_BACKGROUND,
  TEXT_TONES,
  appearanceStyle,
  contrastRatio,
  inkOn,
  parseAccent,
  parseBackground,
  parseHexColor,
  parseTextTone,
  themeColorFor,
} from "@/lib/appearance";

const THEMES = ["dark", "light"] as const;

describe("kleuren: elke combinatie blijft leesbaar", () => {
  for (const theme of THEMES) {
    for (const bg of BACKGROUNDS) {
      for (const tone of TEXT_TONES) {
        it(`${theme} · ${bg.label} · ${tone.label}`, () => {
          const s = bg[theme];
          const t = tone[theme];
          for (const surface of [s.ink, s.panel, s.raised]) {
            // Gewone tekst: ruim leesbaar (WCAG AAA voor hoofdtekst).
            expect(contrastRatio(t.text, surface), `tekst op ${surface}`).toBeGreaterThanOrEqual(7);
            // Grijze tekst: minstens WCAG AA.
            expect(contrastRatio(t.muted, surface), `grijs op ${surface}`).toBeGreaterThanOrEqual(4.5);
            // Lichtste hulptekst: minstens 3,5 (alleen voor kleine hints).
            expect(contrastRatio(t.faint, surface), `hint op ${surface}`).toBeGreaterThanOrEqual(3.5);
          }
        });
      }
    }
  }
});

describe("kleuren: keuzes inlezen", () => {
  it("valt bij onbekende waarden terug op de standaard", () => {
    expect(parseBackground("forest")).toBe("forest");
    expect(parseBackground("rood; background:url(x)")).toBe(DEFAULT_BACKGROUND);
    expect(parseTextTone("warm")).toBe("warm");
    expect(parseTextTone(undefined)).toBe("standard");
    expect(parseAccent("custom")).toBe("custom");
    expect(parseAccent("teal")).toBe("teal");
    expect(parseAccent("x")).toBe("dalfon");
  });

  it("aanvaardt alleen een echte hexkleur als eigen accent", () => {
    expect(parseHexColor("#3A7BD5")).toBe("#3a7bd5");
    expect(parseHexColor("#fff")).toBeNull();
    expect(parseHexColor("red")).toBeNull();
    expect(parseHexColor("#3a7bd5;}body{display:none")).toBeNull();
    expect(parseHexColor(null)).toBeNull();
  });

  it("kiest zwarte of witte knoptekst op een eigen accentkleur", () => {
    expect(inkOn("#ffe066")).toBe("#000000");
    expect(inkOn("#1d3fa8")).toBe("#ffffff");
    for (const hex of ["#ff0000", "#00ff00", "#0000ff", "#777777", "#a9b4ff", "#ffffff", "#000000"]) {
      expect(contrastRatio(hex, inkOn(hex))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("kleuren: wat de app op de pagina zet", () => {
  it("standaardkeuzes zetten niets extra, zodat de gewone stijl geldt", () => {
    expect(
      appearanceStyle({ theme: "dark", accent: "dalfon", customAccent: null, background: "dalfon", textTone: "standard" }),
    ).toEqual({});
  });

  it("zet achtergrond, tekst en eigen accent als CSS-variabelen", () => {
    const style = appearanceStyle({
      theme: "light",
      accent: "custom",
      customAccent: "#1d3fa8",
      background: "sand",
      textTone: "bright",
    });
    expect(style["--color-ink"]).toBe("#f7f3ec");
    expect(style["--color-text"]).toBe("#000000");
    expect(style["--color-accent"]).toBe("#1d3fa8");
    expect(style["--color-accent-ink"]).toBe("#ffffff");
    expect(Object.values(style).every((v) => /^(#[0-9a-f]{6}|color-mix\(in srgb, #[0-9a-f]{6} 85%, #[0-9a-f]{6}\))$/.test(v))).toBe(true);
  });

  it("negeert een eigen accent zonder geldige kleur", () => {
    const style = appearanceStyle({ theme: "dark", accent: "custom", customAccent: null, background: "dalfon", textTone: "standard" });
    expect(style).toEqual({});
  });

  it("de browserbalk op gsm volgt de achtergrond", () => {
    expect(themeColorFor({ theme: "dark", background: "black" })).toBe("#000000");
    expect(themeColorFor({ theme: "light", background: "dalfon" })).toBe("#f4f6fb");
    expect(themeColorFor({ theme: "light", background: "night" })).toBe("#f3f5fa");
  });
});
