import { CAMERA_FOV } from "./introLayout";
import { heroPose } from "./sceneState";

/**
 * De cameraregie buiten de intro. Elke pagina zet `data-pose` op haar secties; hier staat per naam
 * waar de camera hoort te staan. Eén functie berekent uit de scrollpositie één doel, en de renderlus
 * veert daar elk beeld zacht naartoe. Zo kan de camera nooit springen: niet tussen secties, niet bij
 * snel scrollen en niet bij het wisselen van pagina.
 */

export type Pose = {
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  coreDim: number;
  explode: number;
  aperture: number;
  roll: number;
};
export const POSE_KEYS = ["camX", "camY", "camZ", "lookX", "lookY", "lookZ", "coreDim", "explode", "aperture", "roll"] as const;

export type PoseName = "hero" | "kaarten" | "werkwijze" | "stack" | "start" | "contact" | "over" | "diensten" | "lezen" | "web" | "app" | "chatbot" | "automation";

const TAN = Math.tan((CAMERA_FOV * Math.PI) / 360);

type Orbit = {
  /** Hoek rond en boven de kern, in radialen. */
  az: number;
  el: number;
  dist: number;
  /** Waar de kern in beeld staat: -1 = linkerrand, 0 = midden, 1 = rechterrand; idem van onder naar boven. */
  x: number;
  y: number;
  dim: number;
  explode?: number;
  aperture?: number;
  roll?: number;
};

function orbit(o: Orbit, aspect: number): Pose {
  const halfH = o.dist * TAN;
  const right = [Math.cos(o.az), -Math.sin(o.az)];
  const sx = 0 - o.x * halfH * aspect;
  const sy = 0 - o.y * halfH;
  const lookX = right[0] * sx;
  const lookZ = right[1] * sx;
  return {
    camX: Math.sin(o.az) * Math.cos(o.el) * o.dist + lookX,
    camY: Math.sin(o.el) * o.dist + sy,
    camZ: Math.cos(o.az) * Math.cos(o.el) * o.dist + lookZ,
    lookX,
    lookY: sy,
    lookZ,
    coreDim: o.dim,
    explode: o.explode ?? 0,
    aperture: o.aperture ?? 1,
    roll: o.roll ?? 0,
  };
}

/** Alle camerastanden voor deze schermmaat. */
export function poses(width: number, height: number): Record<PoseName, Pose> {
  const aspect = width / height;
  const h = heroPose(width, height);
  const hero: Pose = { camX: h.camX, camY: h.camY, camZ: h.camZ, lookX: h.lookX, lookY: h.lookY, lookZ: 0, coreDim: 0, explode: 0, aperture: 1, roll: 0 };
  const o = (v: Orbit) => orbit(v, aspect);
  if (width >= 1024) {
    return {
      hero,
      kaarten: o({ az: 0.3, el: 0.24, dist: 12.5, x: 0.1, y: -0.42, dim: 0.5, explode: 0.15, roll: 0.02 }),
      werkwijze: o({ az: 0.5, el: 0.34, dist: 12.5, x: 0.05, y: -0.4, dim: 0.42, aperture: 1.25 }),
      stack: o({ az: -0.1, el: 0.1, dist: 10.8, x: 0.5, y: 0.02, dim: 0.1, explode: 1, aperture: 1.1 }),
      start: o({ az: -0.35, el: 0.12, dist: 9.2, x: 0.42, y: 0, dim: 0.12 }),
      contact: o({ az: 0.25, el: 0.14, dist: 12, x: -0.45, y: -0.35, dim: 0.45, aperture: 0.8 }),
      over: o({ az: -0.55, el: 0.2, dist: 9.4, x: 0.42, y: -0.02, dim: 0.05 }),
      diensten: o({ az: 0.45, el: 0.16, dist: 9.8, x: 0.42, y: -0.02, dim: 0.05, explode: 0.12 }),
      lezen: o({ az: 0.2, el: 0.22, dist: 14, x: 0.55, y: -0.3, dim: 0.62 }),
      web: o({ az: 0.35, el: 0.1, dist: 9.4, x: 0.42, y: 0, dim: 0.08 }),
      app: o({ az: -0.45, el: 0.26, dist: 9.4, x: 0.42, y: 0, dim: 0.08 }),
      chatbot: o({ az: 0.1, el: 0.02, dist: 8.2, x: 0.42, y: 0, dim: 0.08, aperture: 1.35 }),
      automation: o({ az: -0.2, el: 0.42, dist: 10, x: 0.42, y: 0, dim: 0.08, explode: 0.45 }),
    };
  }
  // Smal: de kern hangt klein bovenaan bij een paginakop, en ver weg en donker achter tekst.
  const fit = Math.max(9.5, 3.25 / (TAN * aspect));
  const kop = (az: number, el: number, extra: Partial<Orbit> = {}) => o({ az, el, dist: fit * 1.12, x: 0, y: 0.52, dim: 0.1, ...extra });
  const achter = (az: number, extra: Partial<Orbit> = {}) => o({ az, el: 0.12, dist: fit * 1.25, x: 0, y: -0.1, dim: 0.62, ...extra });
  return {
    hero,
    kaarten: achter(0.2),
    werkwijze: achter(0.4),
    stack: achter(-0.1, { explode: 0.6 }),
    start: achter(-0.3, { dim: 0.45 }),
    contact: achter(0.2, { aperture: 0.7 }),
    over: kop(-0.5, 0.18),
    diensten: kop(0.45, 0.14),
    lezen: achter(0.2, { dim: 0.7 }),
    web: kop(0.35, 0.1),
    app: kop(-0.45, 0.24),
    chatbot: kop(0.1, 0.03, { aperture: 1.3 }),
    automation: kop(-0.2, 0.36, { explode: 0.35 }),
  };
}

export type Station = { at: number; pose: Pose };

/** Doel bij een scrollpositie: vloeiend overlopen tussen het station erboven en eronder. */
export function sample(stations: Station[], scroll: number, out: Pose): Pose {
  if (stations.length === 0) return out;
  let i = 0;
  while (i < stations.length - 1 && stations[i + 1].at <= scroll) i++;
  const a = stations[i];
  const b = stations[Math.min(i + 1, stations.length - 1)];
  const span = b.at - a.at;
  const raw = span > 0 ? Math.min(1, Math.max(0, (scroll - a.at) / span)) : 0;
  const t = raw * raw * (3 - 2 * raw);
  for (const k of POSE_KEYS) out[k] = a.pose[k] + (b.pose[k] - a.pose[k]) * t;
  return out;
}

/** Zachte veer zonder doorschieten (kritisch gedempt): begint én eindigt vloeiend. */
export function spring(value: number, target: number, velocity: number, smoothTime: number, dt: number): [number, number] {
  const omega = 2 / smoothTime;
  const x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = value - target;
  const temp = (velocity + omega * change) * dt;
  return [target + (change + temp) * decay, (velocity - omega * temp) * decay];
}

/** De stations van de huidige pagina. PageDirector meet ze; de renderlus leest ze. */
export const director = { stations: [] as Station[] };
