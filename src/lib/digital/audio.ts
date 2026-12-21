"use client";

/**
 * Alle geluiden van de homepage, live gemaakt met de Web Audio API (geen audiobestanden).
 * Staat standaard uit. Er klinkt pas iets als "Geluid" aan staat én de bezoeker iets heeft aangeraakt.
 */

type Ctx = AudioContext;

let ctx: Ctx | null = null;
let master: GainNode | null = null;
let enabled = false;
let hum: { osc: OscillatorNode[]; gain: GainNode } | null = null;

function context(): { ctx: Ctx; master: GainNode } | null {
  if (!enabled || typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") void ctx.resume();
    return master ? { ctx, master } : null;
  } catch {
    return null;
  }
}

export function setSoundEnabled(on: boolean) {
  enabled = on;
  if (!on) {
    stopHum();
    if (ctx && ctx.state === "running") void ctx.suspend();
  }
}

/** Korte toon met een omhullende: de basis van alle bliepjes. */
function tone(freq: number, dur: number, type: OscillatorType, vol: number, glideTo?: number, delay = 0) {
  const a = context();
  if (!a) return;
  const t = a.ctx.currentTime + delay;
  const osc = a.ctx.createOscillator();
  const g = a.ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(a.master);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** Ruisstoot door een filter: voor whooshes en de schokgolf. */
function noise(dur: number, from: number, to: number, vol: number, delay = 0) {
  const a = context();
  if (!a) return;
  const t = a.ctx.currentTime + delay;
  const len = Math.floor(a.ctx.sampleRate * dur);
  const buf = a.ctx.createBuffer(1, len, a.ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = a.ctx.createBufferSource();
  src.buffer = buf;
  const f = a.ctx.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = a.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(a.master);
  src.start(t);
}

export const sfx = {
  /** Typen van een HUD-regel. */
  tick: () => tone(1800 + Math.random() * 400, 0.03, "square", 0.025),
  /** Systeemregel OK. */
  ok: () => tone(880, 0.09, "sine", 0.06, 1320),
  /** Hover over een knop. */
  hover: () => tone(2400, 0.04, "sine", 0.02),
  /** Klik op een knop of optie. */
  click: () => tone(620, 0.08, "triangle", 0.06, 980),
  /** Ontsteking van de energiekern. */
  ignite: () => {
    tone(55, 1.4, "sawtooth", 0.05, 220);
    noise(1.2, 300, 3200, 0.05);
  },
  /** Implosie en uiteenspatten. */
  burst: () => {
    tone(320, 0.25, "sine", 0.08, 40);
    noise(0.9, 4000, 200, 0.09, 0.2);
  },
  /** Schokgolf bij het logo. */
  shock: () => {
    tone(90, 0.7, "sine", 0.12, 38);
    noise(0.6, 900, 120, 0.06);
  },
  /** Paneel opent. */
  open: () => tone(440, 0.16, "sine", 0.05, 880),
  close: () => tone(700, 0.14, "sine", 0.04, 350),
};

/** Lage, opbouwende bromtoon tijdens het opstarten. */
export function startHum() {
  const a = context();
  if (!a || hum) return;
  const t = a.ctx.currentTime;
  const gain = a.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.07, t + 1.6);
  const lp = a.ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(180, t);
  lp.frequency.linearRampToValueAtTime(900, t + 3);
  const osc = [55, 82.5, 110.6].map((f, i) => {
    const o = a.ctx.createOscillator();
    o.type = i === 0 ? "sawtooth" : "sine";
    o.frequency.setValueAtTime(f, t);
    o.frequency.linearRampToValueAtTime(f * 1.5, t + 3);
    o.connect(lp);
    o.start(t);
    return o;
  });
  lp.connect(gain).connect(a.master);
  hum = { osc, gain };
}

export function stopHum(fade = 0.8) {
  if (!hum || !ctx) {
    hum = null;
    return;
  }
  const t = ctx.currentTime;
  const h = hum;
  hum = null;
  try {
    h.gain.gain.cancelScheduledValues(t);
    h.gain.gain.setValueAtTime(Math.max(h.gain.gain.value, 0.0001), t);
    h.gain.gain.exponentialRampToValueAtTime(0.0001, t + fade);
    h.osc.forEach((o) => o.stop(t + fade + 0.05));
  } catch {
    // al gestopt
  }
}
