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
