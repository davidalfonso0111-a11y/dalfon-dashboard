import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/* Alle vormen van de kern worden hier berekend: geen 3D-bestanden om te downloaden. */

/** Vaste, herhaalbare willekeur: de kern ziet er bij elk bezoek hetzelfde uit. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Pantser: een bol van zes- en vijfhoekige platen (Goldberg-veelvlak) die precies op elkaar passen.
 * Elke plaat heeft een afgeschuinde rand en een verzonken middenvlak. Per hoekpunt:
 * aDir = richting van de plaat, aRnd = willekeurig getal, aEdge = 0 (midden) tot 1 (rand),
 * aDepth = 0 (buitenkant) tot 1 (binnenkant, waar het licht van de kern op valt).
 */
export function armorPlates(frequency: number, radius: number): THREE.BufferGeometry {
  const ico = new THREE.IcosahedronGeometry(1, frequency - 1);
  ico.deleteAttribute("uv");
  ico.deleteAttribute("normal");
  const geo = mergeVertices(ico, 1e-4);
  const src = geo.getAttribute("position");
  const index = geo.getIndex()!;
  const around: THREE.Vector3[][] = Array.from({ length: src.count }, () => []);
  for (let i = 0; i < index.count; i += 3) {
    const ids = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const c = new THREE.Vector3();
    ids.forEach((id) => c.add(new THREE.Vector3().fromBufferAttribute(src, id)));
    c.normalize();
    ids.forEach((id) => around[id].push(c));
  }

  const rand = seeded(24);
  const pos: number[] = [];
  const nor: number[] = [];
  const dirs: number[] = [];
  const rnd: number[] = [];
  const edge: number[] = [];
  const depth: number[] = [];
  const ab = new THREE.Vector3();
  const ac = new THREE.Vector3();

  for (let v = 0; v < src.count; v++) {
    const dir = new THREE.Vector3().fromBufferAttribute(src, v).normalize();
    const u = new THREE.Vector3().crossVectors(Math.abs(dir.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0), dir).normalize();
    const w = new THREE.Vector3().crossVectors(dir, u);
    const corners = around[v]
      .map((c) => ({ x: c.dot(u), y: c.dot(w) }))
      .sort((a, b) => Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x));
    const r = rand();
    // Hoogte van het vlak zodat naburige platen op dezelfde bol liggen.
    const at = (k: number, h: number) =>
      corners.map((c) => dir.clone().multiplyScalar(radius * h).addScaledVector(u, c.x * radius * k).addScaledVector(w, c.y * radius * k));
    const sunk = r > 0.72 ? 0.014 : -0.016;
    // [schaal, hoogte, diepte] van binnen (onderkant) naar het midden van de bovenkant.
    const levels: [number, number, number][] = [
      [0.9, 0.925, 1],
      [0.955, 0.975, 0.35],
      [0.9, 0.992, 0],
      [0.62, 0.992, 0],
      [0.57, 0.992 + sunk, 0],
    ];
    const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, e: number[], d: number[]) => {
      ab.subVectors(b, a);
      ac.subVectors(c, a);
      const n = ab.cross(ac).normalize();
      [a, b, c].forEach((p, i) => {
        pos.push(p.x, p.y, p.z);
        nor.push(n.x, n.y, n.z);
        dirs.push(dir.x, dir.y, dir.z);
        rnd.push(r);
        edge.push(e[i]);
        depth.push(d[i]);
      });
    };
    const N = corners.length;
    for (let l = 0; l < levels.length - 1; l++) {
      const A = at(levels[l][0], levels[l][1]);
      const B = at(levels[l + 1][0], levels[l + 1][1]);
      const [ea, , da] = levels[l];
      const [eb, , db] = levels[l + 1];
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N;
        tri(A[i], A[j], B[j], [ea, ea, eb], [da, da, db]);
        tri(A[i], B[j], B[i], [ea, eb, eb], [da, db, db]);
      }
    }
    const top = at(levels[4][0], levels[4][1]);
    const mid = dir.clone().multiplyScalar(radius * levels[4][1]);
    const bottom = at(levels[0][0], levels[0][1]);
    const low = dir.clone().multiplyScalar(radius * levels[0][1]);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      tri(mid, top[i], top[j], [0, 0.57, 0.57], [0, 0, 0]);
      tri(low, bottom[j], bottom[i], [0, 0.9, 0.9], [1, 1, 1]);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("aDir", new THREE.Float32BufferAttribute(dirs, 3));
  out.setAttribute("aRnd", new THREE.Float32BufferAttribute(rnd, 1));
  out.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  out.setAttribute("aDepth", new THREE.Float32BufferAttribute(depth, 1));
  return out;
}

type Tone = readonly [number, number, number];

/**
 * Eén stuk van een ring met een afgeschuind rechthoekig profiel, gedraaid rond de z-as, met kopvlakken.
 * De uv.x loopt mee met de hoek (0–1 rond de hele ring), voor lichtpulsen.
 */
export function ringSector(
  R: number,
  halfWidth: number,
  halfDepth: number,
  chamfer: number,
  from: number,
  to: number,
  tone: Tone = [1, 1, 1],
  z = 0,
): THREE.BufferGeometry {
  const w = halfWidth;
  const d = halfDepth;
  const c = Math.min(chamfer, w * 0.9, d * 0.9);
  const prof: [number, number][] = [
    [w, -d + c],
    [w, d - c],
    [w - c, d],
    [-w + c, d],
    [-w, d - c],
    [-w, -d + c],
    [-w + c, -d],
    [w - c, -d],
  ];
  const span = to - from;
  const n = Math.max(1, Math.ceil((span / (Math.PI * 2)) * 220));
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const put = (r: number, ax: number, a: number, nr: number, nz: number) => {
    pos.push((R + r) * Math.cos(a), (R + r) * Math.sin(a), ax + z);
    nor.push(nr * Math.cos(a), nr * Math.sin(a), nz);
    uv.push(a / (Math.PI * 2), 0);
  };
  for (let e = 0; e < prof.length; e++) {
    const [r0, z0] = prof[e];
    const [r1, z1] = prof[(e + 1) % prof.length];
    const len = Math.hypot(r1 - r0, z1 - z0);
    const nr = (z1 - z0) / len;
    const nz = -(r1 - r0) / len;
    const base = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const a = from + (span * i) / n;
      put(r0, z0, a, nr, nz);
      put(r1, z1, a, nr, nz);
    }
    for (let i = 0; i < n; i++) {
      const k = base + i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  if (span < Math.PI * 2 - 1e-3) {
    for (const [a, sign] of [
      [from, -1],
      [to, 1],
    ] as const) {
      const base = pos.length / 3;
      prof.forEach(([r, ax]) => {
        pos.push((R + r) * Math.cos(a), (R + r) * Math.sin(a), ax + z);
        nor.push(-Math.sin(a) * sign, Math.cos(a) * sign, 0);
        uv.push(a / (Math.PI * 2), 0);
      });
      for (let i = 1; i < prof.length - 1; i++) {
        if (sign > 0) idx.push(base, base + i + 1, base + i);
        else idx.push(base, base + i, base + i + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  const col = new Float32Array(pos.length);
  for (let i = 0; i < col.length; i += 3) col.set(tone, i);
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

const STEEL: Tone = [0.42, 0.5, 0.58];
const DARK: Tone = [0.09, 0.12, 0.16];
const BRIGHT: Tone = [0.78, 0.86, 0.92];
const BRASS: Tone = [0.95, 0.62, 0.24];

export type RingSpec = { R: number; plates: number; width: number; depth: number; seed: number; brass?: boolean };

/** Een gefreesde ring: doorlopende rail, pantserdelen met naden, modules, maatstreepjes en een lichtgoot. */
export function machinedRing({ R, plates, width, depth, seed, brass }: RingSpec) {
  const rand = seeded(seed);
  const TAU = Math.PI * 2;
  const metal: THREE.BufferGeometry[] = [];
  const light: THREE.BufferGeometry[] = [];
  // Rail
  metal.push(ringSector(R, width * 0.55, depth * 0.62, width * 0.12, 0, TAU, DARK));
  // Pantserdelen met ongelijke lengtes
  const cuts = Array.from({ length: plates }, () => 0.6 + rand());
  const sum = cuts.reduce((a, b) => a + b, 0);
  let a = 0;
  const gap = 0.022 / R + 0.008;
  cuts.forEach((c, i) => {
    const len = (c / sum) * TAU;
    const from = a + gap;
    const to = a + len - gap;
    const kind = rand();
    const tone = kind > 0.82 && brass ? BRASS : kind > 0.45 ? STEEL : DARK;
    metal.push(ringSector(R, width, depth, width * 0.28, from, to, tone));
    // Verhoogde module met twee boutstroken
    if (i % 3 === 0) {
      const m = (from + to) / 2;
      const half = Math.min((to - from) * 0.28, 0.12);
      metal.push(ringSector(R + width * 0.35, width * 0.95, depth * 1.32, width * 0.22, m - half, m + half, STEEL));
      metal.push(ringSector(R + width * 0.35, width * 0.6, depth * 1.42, width * 0.1, m - half * 0.72, m - half * 0.5, BRIGHT));
      metal.push(ringSector(R + width * 0.35, width * 0.6, depth * 1.42, width * 0.1, m + half * 0.5, m + half * 0.72, BRIGHT));
    }
    a += len;
  });
  // Maatstreepjes aan voor- en achterkant
  const ticks = Math.round(R * 60);
  for (let i = 0; i < ticks; i++) {
    const t = (i / ticks) * TAU;
    const big = i % 10 === 0;
    for (const s of [1, -1])
      metal.push(ringSector(R - width * 0.45, width * (big ? 0.34 : 0.18), 0.003, 0.001, t, t + 0.006 / R, BRIGHT, s * (depth + 0.002)));
  }
  // Lichtgoten: binnenkant rondom, en twee smalle lijnen op de voor- en achterkant
  light.push(ringSector(R - width * 1.02, 0.006, depth * 0.24, 0.002, 0, TAU));
  for (const s of [1, -1]) light.push(ringSector(R + width * 0.38, 0.006, 0.004, 0.001, 0, TAU, [1, 1, 1], s * depth));
  return { metal: mergeGeometries(metal), light: mergeGeometries(light) };
}

/** Voet onder de kern: gestapelde gefreesde schijven met lichtgoten. Ligt plat (y omhoog). */
export function pedestal() {
  const TAU = Math.PI * 2;
  const metal = [
    ringSector(1.5, 0.3, 0.05, 0.03, 0, TAU, DARK),
    ringSector(0.95, 0.12, 0.08, 0.03, 0, TAU, STEEL),
    ringSector(0.45, 0.2, 0.06, 0.03, 0, TAU, DARK),
  ];
  const light = [ringSector(1.13, 0.012, 0.055, 0.004, 0, TAU), ringSector(1.86, 0.01, 0.03, 0.004, 0, TAU)];
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU;
    metal.push(ringSector(1.52, 0.22, 0.075, 0.02, a + 0.03, a + TAU / 24 - 0.03, i % 6 === 0 ? STEEL : DARK));
  }
  return { metal: mergeGeometries(metal).rotateX(-Math.PI / 2), light: mergeGeometries(light).rotateX(-Math.PI / 2) };
}

/** 24-cel: het regelmatige vierdimensionale lichaam met 24 hoekpunten en 96 ribben. */
export function cell24() {
  const verts: [number, number, number, number][] = [];
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++)
      for (const a of [1, -1])
        for (const b of [1, -1]) {
          const v: [number, number, number, number] = [0, 0, 0, 0];
          v[i] = a / Math.SQRT2;
          v[j] = b / Math.SQRT2;
          verts.push(v);
        }
  const edges: [number, number][] = [];
  for (let i = 0; i < verts.length; i++)
    for (let j = i + 1; j < verts.length; j++) {
      const d = verts[i].reduce((s, x, k) => s + (x - verts[j][k]) ** 2, 0);
      if (Math.abs(d - 1) < 1e-6) edges.push([i, j]);
    }
  return { verts, edges };
}

/** Naadloos herhalende 3D-ruis als textuur: veel goedkoper in de shader dan ruis berekenen. */
export function noiseTexture(size = 48): THREE.Data3DTexture {
  const rand = seeded(7);
  const data = new Uint8Array(size ** 3);
  const octaves = [6, 12, 24].map((cells) => ({ cells, grid: Float32Array.from({ length: cells ** 3 }, () => rand()) }));
  const smooth = (t: number) => t * t * (3 - 2 * t);
  let o = 0;
  for (let z = 0; z < size; z++)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let sum = 0;
        let amp = 0.55;
        for (const { cells, grid } of octaves) {
          const s = cells / size;
          const fx = x * s, fy = y * s, fz = z * s;
          const x0 = Math.floor(fx), y0 = Math.floor(fy), z0 = Math.floor(fz);
          const tx = smooth(fx - x0), ty = smooth(fy - y0), tz = smooth(fz - z0);
          const g = (i: number, j: number, k: number) => grid[(i % cells) + (j % cells) * cells + (k % cells) * cells * cells];
          const l = (p: number, q: number, t: number) => p + (q - p) * t;
          sum +=
            amp *
            l(
              l(l(g(x0, y0, z0), g(x0 + 1, y0, z0), tx), l(g(x0, y0 + 1, z0), g(x0 + 1, y0 + 1, z0), tx), ty),
              l(l(g(x0, y0, z0 + 1), g(x0 + 1, y0, z0 + 1), tx), l(g(x0, y0 + 1, z0 + 1), g(x0 + 1, y0 + 1, z0 + 1), tx), ty),
              tz,
            );
          amp *= 0.52;
        }
        data[o++] = Math.min(255, (sum / 0.99) * 255);
      }
  const tex = new THREE.Data3DTexture(data, size, size, size);
  tex.format = THREE.RedFormat;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}
