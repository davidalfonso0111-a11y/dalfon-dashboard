import { describe, expect, it } from "vitest";
import { armorPlates, cell24, machinedRing, noiseTexture } from "@/components/digital/scene/core/geometry";
import { heroPose } from "@/lib/digital/sceneState";

describe("3D-kern", () => {
  it("bouwt een echte 24-cel: 24 hoekpunten, 96 ribben, 8 per hoekpunt", () => {
    const { verts, edges } = cell24();
    expect(verts).toHaveLength(24);
    expect(edges).toHaveLength(96);
    const degree = new Array(24).fill(0);
    edges.flat().forEach((v) => degree[v]++);
    expect(new Set(degree)).toEqual(new Set([8]));
  });

  it("maakt pantserplaten en ringen zonder ongeldige getallen en binnen het budget", () => {
    const plates = armorPlates(5, 1.22);
    const ring = machinedRing({ R: 2.34, plates: 23, width: 0.1, depth: 0.095, seed: 29 });
    const dirs = plates.getAttribute("aDir").array;
    const unique = new Set<string>();
    for (let i = 0; i < dirs.length; i += 3) unique.add(`${dirs[i].toFixed(3)},${dirs[i + 1].toFixed(3)},${dirs[i + 2].toFixed(3)}`);
    expect(unique.size).toBe(252); // 10 · 5² + 2 platen
    for (const g of [plates, ring.metal, ring.light]) {
      for (const name of ["position", "normal"]) expect(Array.from(g.getAttribute(name).array).every(Number.isFinite)).toBe(true);
    }
    expect(plates.getAttribute("position").count / 3).toBeLessThan(20_000);
    expect(ring.metal.getIndex()!.count / 3).toBeLessThan(40_000);
  });

  it("vult de ruistextuur met genoeg contrast", () => {
    const d = noiseTexture(24).image.data as Uint8Array;
    expect(Math.max(...d) - Math.min(...d)).toBeGreaterThan(90);
  });

  it("zet de kern rechts naast de tekst op brede schermen en erboven op gsm", () => {
    expect(heroPose(1440, 900).camX).toBeLessThan(-1);
    const phone = heroPose(390, 844);
    expect(phone.camX).toBe(0);
    expect(phone.lookY).toBeLessThan(-2);
  });
});
