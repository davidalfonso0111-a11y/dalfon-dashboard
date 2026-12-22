/**
 * Kwaliteitsniveau voor de 3D-scène. Begint voorzichtig op basis van het toestel en wordt daarna
 * stap voor stap lichter gemaakt als het toestel het niet vlot haalt (zie RELIEF en scene/Experience).
 */

export type Tier = "high" | "medium" | "low";

export type QualityProfile = {
  tier: Tier;
  /** Aantal deeltjes in de datastorm en het logo. */
  particles: number;
  /** Stappen door het plasma per pixel: meer is fijner en zwaarder. */
  plasmaSteps: number;
  /** Aantal datastromen en stofdeeltjes in de ruimte. */
  streams: number;
  dust: number;
  /** Bereik van de pixelverhouding van de canvas. */
  dpr: [number, number];
  /** Postprocessing: bloom, chromatische aberratie, korrel, vignet. */
  effects: boolean;
};

export const PROFILES: Record<Tier, QualityProfile> = {
  high: { tier: "high", particles: 40_000, plasmaSteps: 40, streams: 64, dust: 900, dpr: [1, 1.75], effects: true },
  medium: { tier: "medium", particles: 24_000, plasmaSteps: 26, streams: 44, dust: 550, dpr: [1, 1.4], effects: true },
  low: { tier: "low", particles: 12_000, plasmaSteps: 16, streams: 24, dust: 260, dpr: [1, 1], effects: false },
};

export type DeviceHints = {
  coarsePointer: boolean;
  cores: number;
  memoryGb: number | null;
  shortSide: number;
};

/** Startniveau op basis van wat het toestel over zichzelf zegt. "3D in hoge kwaliteit" uit = nooit hoger dan medium. */
export function initialTier(hints: DeviceHints, highQuality: boolean): Tier {
  const mobile = hints.coarsePointer || hints.shortSide < 700;
  let tier: Tier = mobile ? "low" : "high";
  if (!mobile && (hints.cores <= 4 || (hints.memoryGb !== null && hints.memoryGb <= 4))) tier = "medium";
  if (!highQuality && tier === "high") tier = "medium";
  return tier;
}

/**
 * Bijsturen tijdens het gebruik gaat maar één kant op en verandert alleen de scherpte (en als laatste
 * de nabewerking). Vormen en materialen blijven staan: die opnieuw bouwen gaf zichtbare haperingen.
 */
export const RELIEF = [
  { scale: 1, effects: true },
  { scale: 0.8, effects: true },
  { scale: 0.64, effects: true },
  { scale: 0.64, effects: false },
] as const;

/** Volgende trap als een toestel het niet haalt (gemiddelde beeldtijd in ms), anders dezelfde. */
export function relieve(level: number, averageMs: number): number {
  return averageMs > 1000 / 46 ? Math.min(level + 1, RELIEF.length - 1) : level;
}

export function readDeviceHints(): DeviceHints {
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    coarsePointer: window.matchMedia("(pointer: coarse)").matches,
    cores: nav.hardwareConcurrency || 4,
    memoryGb: typeof nav.deviceMemory === "number" ? nav.deviceMemory : null,
    shortSide: Math.min(window.innerWidth, window.innerHeight),
  };
}

/** Kan dit toestel WebGL? Zo niet, dan tonen we de lichte CSS/SVG-versie. */
export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
