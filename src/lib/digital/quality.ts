/**
 * Kwaliteitsniveau voor de 3D-scène. Begint voorzichtig op basis van het toestel en wordt daarna
 * bijgestuurd door de PerformanceMonitor van drei (zie scene/Experience).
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
  low: { tier: "low", particles: 12_000, plasmaSteps: 16, streams: 24, dust: 260, dpr: [0.75, 1], effects: false },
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

/** Eén stap omlaag of omhoog, binnen de grenzen (en nooit boven medium als HQ uit staat). */
export function stepTier(tier: Tier, direction: "down" | "up", highQuality: boolean): Tier {
  const order: Tier[] = ["low", "medium", "high"];
  const max = highQuality ? 2 : 1;
  const i = order.indexOf(tier) + (direction === "up" ? 1 : -1);
  return order[Math.max(0, Math.min(max, i))];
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
