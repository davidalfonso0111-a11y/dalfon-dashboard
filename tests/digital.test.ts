import { describe, expect, it } from "vitest";
import { initialTier, stepTier, PROFILES } from "../src/lib/digital/quality";
import { DEFAULT_SETTINGS, parseSettings } from "../src/lib/digital/store";

describe("kwaliteit van de 3D-scène", () => {
  const desktop = { coarsePointer: false, cores: 8, memoryGb: 8, shortSide: 900 };
  const phone = { coarsePointer: true, cores: 8, memoryGb: 4, shortSide: 390 };
  it("start hoog op een sterke computer, laag op een gsm", () => {
    expect(initialTier(desktop, true)).toBe("high");
    expect(initialTier(phone, true)).toBe("low");
    expect(initialTier({ ...desktop, cores: 4 }, true)).toBe("medium");
  });
  it("gaat nooit boven medium als hoge kwaliteit uit staat", () => {
    expect(initialTier(desktop, false)).toBe("medium");
    expect(stepTier("medium", "up", false)).toBe("medium");
    expect(stepTier("medium", "up", true)).toBe("high");
    expect(stepTier("low", "down", true)).toBe("low");
  });
  it("heeft ongeveer 40.000 deeltjes op desktop en 12.000 op mobiel", () => {
    expect(PROFILES.high.particles).toBe(40_000);
    expect(PROFILES.low.particles).toBe(12_000);
  });
});

describe("instellingen", () => {
  it("neemt alleen geldige waarden over", () => {
    expect(parseSettings({ sound: true, voice: "ja" }, DEFAULT_SETTINGS)).toEqual({ ...DEFAULT_SETTINGS, sound: true });
    expect(parseSettings(null, DEFAULT_SETTINGS)).toEqual(DEFAULT_SETTINGS);
  });
});

import { INK_SHIFT_EM, MARK_INK_EM, introLogoPx, introMarkFontPx, pxPerUnit } from "@/lib/digital/introLayout";
import { INTRO_BOOT_SCRIPT, INTRO_HIDE_CSS } from "@/lib/digital/introBoot";

describe("intro-layout", () => {
  it("laat naast het logo plaats voor de HUD-panelen op brede schermen", () => {
    expect(introLogoPx(1440, 900)).toBe(760);
    expect(introLogoPx(390, 844)).toBeCloseTo(327.6, 1);
  });
  it("rekent de lettergrootte uit de logobreedte", () => {
    expect(introMarkFontPx(1440, 900) * MARK_INK_EM).toBeCloseTo(760, 5);
    expect(INK_SHIFT_EM).toBeGreaterThan(0.07);
    expect(INK_SHIFT_EM).toBeLessThan(0.09);
  });
  it("pixels per wereldeenheid op afstand 6", () => {
    expect(pxPerUnit(900)).toBeCloseTo(900 / (12 * Math.tan(Math.PI / 8)), 5);
  });
  it("inline script respecteert minder beweging en ?intro=uit", () => {
    expect(INTRO_BOOT_SCRIPT).toContain("prefers-reduced-motion");
    expect(INTRO_BOOT_SCRIPT).toContain("'uit'");
    expect(INTRO_BOOT_SCRIPT).toContain("9000");
    expect(INTRO_HIDE_CSS).toContain("[data-hero-title]");
  });
});
