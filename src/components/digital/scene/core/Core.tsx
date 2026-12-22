"use client";

/* eslint-disable react-hooks/immutability --
   three.js-objecten (materialen, uniforms) worden bewust per frame aangepast in useFrame. Zo werkt R3F. */

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import * as THREE from "three";
import { scene, telemetry } from "@/lib/digital/sceneState";
import type { QualityProfile } from "@/lib/digital/quality";
import {
  armorClamp,
  armorEmissive,
  armorFragHead,
  armorHead,
  armorNormal,
  armorPosition,
  armorRoughness,
  boltFragment,
  boltVertex,
  channelFragment,
  channelVertex,
  dialFragment,
  glowFragment,
  glowVertex,
  plasmaFragment,
  plasmaVertex,
  ringClamp,
} from "../../shaders/core";
import { armorPlates, cell24, machinedRing, pedestal, type RingSpec } from "./geometry";

export const ARMOR_R = 1.22;
const PLASMA_R = 0.62;
const CELL_R = 0.82;
const FLOOR_Y = -2.95;

const RINGS: (RingSpec & { color: string; speed: number })[] = [
  { R: 1.62, plates: 13, width: 0.075, depth: 0.085, seed: 3, brass: true, color: "#1fd8ff", speed: 0.16 },
  { R: 1.96, plates: 17, width: 0.085, depth: 0.07, seed: 11, color: "#2f7dff", speed: -0.11 },
  { R: 2.34, plates: 23, width: 0.1, depth: 0.095, seed: 29, brass: true, color: "#1fd8ff", speed: 0.08 },
];

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;
/** Linten die naar de camera wijzen overlappen zichzelf vaak: neem dan het felste punt in plaats van de som. */
export const brightest = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendEquation: THREE.MaxEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
} as const;

/** Tijd en vermogen, gedeeld door alle onderdelen van de kern. */
type Shared = { uTime: { value: number }; uPower: { value: number } };

/** Het 4D-lichaam: 24 hoekpunten draaien in vier dimensies en worden elk frame naar 3D geprojecteerd. */
function Cell({ shared, still }: { shared: Shared; still: boolean }) {
  const rods = useRef<THREE.InstancedMesh>(null);
  const nodes = useRef<THREE.InstancedMesh>(null);
  const { verts, edges } = useMemo(() => cell24(), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: true }), []);
  const tmp = useMemo(
    () => ({
      p: verts.map(() => new THREE.Vector3()),
      w: new Float32Array(verts.length),
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      up: new THREE.Vector3(0, 1, 0),
      d: new THREE.Vector3(),
      mid: new THREE.Vector3(),
      s: new THREE.Vector3(),
      c: new THREE.Color(),
      far: new THREE.Color("#0b3fd0"),
      near: new THREE.Color("#7df4ff"),
    }),
    [verts],
  );

  useFrame(() => {
    if (!rods.current || !nodes.current) return;
    const t = still ? 3 : shared.uTime.value;
    // Twee onafhankelijke draaivlakken met de vierde as (XW, ZW) en één gewone (XY).
    const xw = t * 0.31 + scene.scroll * Math.PI * 2;
    const zw = t * 0.23;
    const xy = t * 0.12;
    telemetry.xw = xw;
    telemetry.zw = zw;
    const [cx, sx, cz, sz, cy, sy] = [Math.cos(xw), Math.sin(xw), Math.cos(zw), Math.sin(zw), Math.cos(xy), Math.sin(xy)];
    const size = CELL_R * (1 + scene.explode * 0.35);
    verts.forEach(([x0, y0, z0, w0], i) => {
      let x = x0 * cx - w0 * sx;
      let w = x0 * sx + w0 * cx;
      const z = z0 * cz - w * sz;
      w = z0 * sz + w * cz;
      const y = x * sy + y0 * cy;
      x = x * cy - y0 * sy;
      const k = (size * 1.35) / (2.1 - w);
      tmp.p[i].set(x * k, y * k, z * k);
      tmp.w[i] = w;
    });
    const glow = shared.uPower.value;
    edges.forEach(([a, b], i) => {
      const w = (tmp.w[a] + tmp.w[b]) / 2;
      const f = (w + 1) / 2;
      tmp.d.subVectors(tmp.p[b], tmp.p[a]);
      const len = tmp.d.length();
      tmp.q.setFromUnitVectors(tmp.up, tmp.d.divideScalar(len));
      tmp.mid.addVectors(tmp.p[a], tmp.p[b]).multiplyScalar(0.5);
      const thick = 0.003 + f * 0.0035;
      rods.current!.setMatrixAt(i, tmp.m.compose(tmp.mid, tmp.q, tmp.s.set(thick, len, thick)));
      rods.current!.setColorAt(i, tmp.c.lerpColors(tmp.far, tmp.near, f).multiplyScalar((0.45 + f * f * 1.7) * glow));
    });
    verts.forEach((_, i) => {
      const f = (tmp.w[i] + 1) / 2;
      const r = 0.01 + f * 0.014;
      nodes.current!.setMatrixAt(i, tmp.m.compose(tmp.p[i], tmp.q.identity(), tmp.s.set(r, r, r)));
      nodes.current!.setColorAt(i, tmp.c.set(i % 6 === 0 ? "#ffb060" : "#c8fbff").multiplyScalar((0.7 + f * f * 0.9) * glow));
    });
    for (const mesh of [rods.current, nodes.current]) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh ref={rods} args={[undefined, undefined, edges.length]} material={material} frustumCulled={false}>
        <cylinderGeometry args={[1, 1, 1, 6, 1, true]} />
      </instancedMesh>
      <instancedMesh ref={nodes} args={[undefined, undefined, verts.length]} material={material} frustumCulled={false}>
        <icosahedronGeometry args={[1, 2]} />
      </instancedMesh>
    </>
  );
}

function Ring({ spec, shared }: { spec: (typeof RINGS)[number]; shared: Shared }) {
  const geo = useMemo(() => machinedRing(spec), [spec]);
  const metal = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.3 });
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace("#include <opaque_fragment>", `${ringClamp}\n#include <opaque_fragment>`);
    };
    return m;
  }, []);
  const light = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: channelVertex,
        fragmentShader: channelFragment,
        uniforms: { ...shared, uSpeed: { value: spec.speed }, uColor: { value: new THREE.Color(spec.color) } },
      }),
    [shared, spec],
  );
  useEffect(
    () => () => {
      geo.metal.dispose();
      geo.light.dispose();
    },
    [geo],
  );
  return (
    <>
      <mesh geometry={geo.metal} material={metal} />
      <mesh geometry={geo.light} material={light} />
    </>
  );
}

/** Asjes waarmee een ring in de volgende hangt. */
function Pins({ from, to, axis }: { from: number; to: number; axis: "x" | "y" }) {
  const mid = (from + to) / 2;
  return [1, -1].map((s) => (
    <group key={s} position={axis === "x" ? [mid * s, 0, 0] : [0, mid * s, 0]} rotation={axis === "x" ? [0, 0, Math.PI / 2] : [0, 0, 0]}>
      <mesh>
        <cylinderGeometry args={[0.028, 0.028, to - from, 20]} />
        <meshStandardMaterial color="#c9d6e0" metalness={1} roughness={0.18} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.055, 0.055, (to - from) * 0.34, 6]} />
        <meshStandardMaterial color="#f0a04a" metalness={1} roughness={0.28} />
      </mesh>
    </group>
  ));
}

/**
 * De DALFON-kern, een eigen ontwerp: een plasma dat echt volume heeft, daaromheen een vierdimensionaal
 * lichaam (24-cel), een pantser van losse platen dat zich opent naar de bezoeker en met de muis meekijkt,
 * en drie gefreesde ringen die als een cardanische ophanging in elkaar draaien.
 *
 * scene.core bouwt haar op (platen vliegen naar hun plaats), scene.implode sluit en krimpt haar,
 * scene.explode trekt de lagen uit elkaar en scene.coreDim dimt al het licht.
 */
export function Core({ still, profile, noise }: { still: boolean; profile: QualityProfile; noise: THREE.Data3DTexture }) {
  const root = useRef<THREE.Group>(null);
  const shell = useRef<THREE.Group>(null);
  const outer = useRef<THREE.Group>(null);
  const middle = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const plasma = useRef<THREE.Mesh>(null);
  const dials = useRef<THREE.Group>(null);
  const base = useRef<THREE.Group>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const footLamp = useRef<THREE.PointLight>(null);
  const clock = useRef(still ? 3 : 0);

  const shared = useMemo<Shared>(() => ({ uTime: { value: 0 }, uPower: { value: 1 } }), []);
  const look = useMemo(() => ({ world: new THREE.Vector3(0, 0, 1), local: { value: new THREE.Vector3(0, 0, 1) }, q: new THREE.Quaternion(), x: 0, y: 0 }), []);
  const armorU = useMemo(
    () => ({ uAssemble: { value: 0 }, uExplode: { value: 0 }, uAperture: { value: 0.9 }, uRadius: { value: ARMOR_R }, uLook: look.local }),
    [look],
  );

  const plates = useMemo(() => armorPlates(profile.tier === "low" ? 4 : 5, ARMOR_R), [profile.tier]);
  useEffect(() => () => plates.dispose(), [plates]);
  const armorMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ color: "#8b98a6", metalness: 1, roughness: 0.32, side: THREE.DoubleSide });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, armorU);
      s.vertexShader = s.vertexShader
        .replace("#include <common>", `#include <common>\n${armorHead}`)
        .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n${armorNormal}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n${armorPosition}`);
      s.fragmentShader = s.fragmentShader
        .replace("#include <common>", `#include <common>\n${armorFragHead}`)
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>\n${armorRoughness}`)
        .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${armorEmissive}`)
        .replace("#include <opaque_fragment>", `${armorClamp}\n#include <opaque_fragment>`);
    };
    return m;
  }, [shared, armorU]);

  const plasmaMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: plasmaVertex,
        fragmentShader: plasmaFragment,
        defines: { STEPS: profile.plasmaSteps },
        uniforms: { ...shared, uNoise: { value: noise }, uRadius: { value: PLASMA_R } },
        side: THREE.BackSide,
        ...additive,
      }),
    [shared, noise, profile.plasmaSteps],
  );
  const boltU = useMemo(() => ({ value: 1 }), []);
  const bolts = useMemo(() => {
    const count = 9;
    const plane = new THREE.PlaneGeometry(1, 2, 18, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute("position", plane.getAttribute("position"));
    g.setAttribute("uv", plane.getAttribute("uv"));
    g.setAttribute("aId", new THREE.InstancedBufferAttribute(Float32Array.from({ length: count }, (_, i) => i + 1), 1));
    g.instanceCount = count;
    const m = new THREE.ShaderMaterial({ vertexShader: boltVertex, fragmentShader: boltFragment, uniforms: { ...shared, uReach: boltU }, side: THREE.DoubleSide, ...brightest });
    return { g, m };
  }, [shared, boltU]);
  const dialMats = useMemo(
    () =>
      [1, -1].map(
        (flip) =>
          new THREE.ShaderMaterial({ vertexShader: glowVertex, fragmentShader: dialFragment, uniforms: { ...shared, uFlip: { value: flip } }, side: THREE.DoubleSide, ...additive }),
      ),
    [shared],
  );
  const glow = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: glowVertex,
        fragmentShader: glowFragment,
        uniforms: { uPower: { value: 1 }, uColor: { value: new THREE.Color(0.0, 0.32, 0.62) } },
        depthTest: false,
        ...additive,
      }),
    [],
  );
  const foot = useMemo(() => pedestal(), []);
  const footMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.36 }), []);
  const footLight = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: channelVertex,
        fragmentShader: channelFragment,
        uniforms: { ...shared, uSpeed: { value: 0.12 }, uColor: { value: new THREE.Color("#1fb8ff") } },
      }),
    [shared],
  );

  useFrame((state, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    if (!still) clock.current += delta;
    const t = clock.current;
    const on = scene.core;
    const flicker = still ? 1 : 1 + Math.sin(t * 2.3) * 0.05 + Math.sin(t * 7.1) * 0.025;
    const power = THREE.MathUtils.smoothstep(on, 0.15, 0.8) * (1 - scene.coreDim * 0.78) * flicker * (1 + scene.implode * 1.6);
    shared.uTime.value = t;
    shared.uPower.value = power;
    state.scene.environmentIntensity = (0.25 + 0.75 * Math.min(1, on * 1.4)) * (1 - scene.coreDim * 0.72);
    if (lamp.current) lamp.current.intensity = power * 1.1;
    if (footLamp.current) footLamp.current.intensity = power * 3;
    glow.uniforms.uPower.value = power * (0.13 + scene.implode * 1.4);

    if (root.current) {
      // Tot de scène klaar is altijd tekenen (achter het laadscherm): dan zijn de shaders al gecompileerd
      // en hapert de ontsteking niet.
      root.current.visible = on > 0.002 || !scene.ready;
      root.current.scale.setScalar(1 - scene.implode * 0.8);
      root.current.position.y = still ? 0 : Math.sin(t * 0.55) * 0.045;
    }

    // Het pantser opent naar de bezoeker en kijkt mee met de muis.
    const k = 1 - Math.exp(-delta * 3);
    look.x += ((still ? 0 : state.pointer.x) - look.x) * k;
    look.y += ((still ? 0 : state.pointer.y) - look.y) * k;
    const breathe = still ? 0 : Math.sin(t * 0.4) * 0.5 + 0.5;
    const drift = still ? 0 : Math.sin(t * 0.23) * 0.22;
    look.world
      .copy(state.camera.position)
      .normalize()
      .add(look.local.value.clone().set(look.x * 0.55 + drift + 0.12, look.y * 0.4 + 0.16, 0))
      .normalize();
    if (shell.current) {
      if (!still) shell.current.rotation.y += delta * 0.09 * (1 + scene.implode * 20);
      shell.current.rotation.x = 0.18 + scene.scroll * 1.4;
      shell.current.updateWorldMatrix(true, false);
      look.local.value.copy(look.world).applyQuaternion(shell.current.getWorldQuaternion(look.q).invert());
    }
    armorU.uAssemble.value = on;
    armorU.uExplode.value = scene.explode;
    armorU.uAperture.value = Math.max(0.05, (0.52 + breathe * 0.14) * scene.aperture * (1 - scene.implode));
    boltU.value = ARMOR_R * (0.94 + scene.explode * 0.7);
    telemetry.aperture = armorU.uAperture.value / 0.66;

    // Cardanische ophanging: elke ring hangt in de vorige.
    const spin = 1 + scene.implode * 5;
    if (outer.current && middle.current && inner.current) {
      if (!still) {
        outer.current.rotation.y += delta * 0.13 * spin;
        middle.current.rotation.x += delta * 0.19 * spin;
        inner.current.rotation.y -= delta * 0.27 * spin;
      }
      const build = THREE.MathUtils.smoothstep(on, 0.05, 0.75);
      outer.current.scale.setScalar(build * (1 + scene.explode * 0.34));
      middle.current.scale.setScalar(1 + scene.explode * 0.06);
      inner.current.scale.setScalar(1 + scene.explode * 0.04);
    }
    if (dials.current) dials.current.scale.setScalar(THREE.MathUtils.smoothstep(on, 0.4, 1) * (1 + scene.explode * 0.3));
    if (base.current) base.current.visible = on > 0.02 || !scene.ready;
  });

  return (
    <>
      {/* Lampen buiten de groepen: als hun aantal wisselt, moet three.js alle materialen opnieuw compileren. */}
      <pointLight ref={lamp} color="#38c8ff" distance={9} decay={1.8} />
      <pointLight ref={footLamp} position={[0, FLOOR_Y + 0.76, 0]} color="#2f9dff" distance={5} decay={2} />
      <group ref={root}>
        <Billboard>
          <mesh material={glow} renderOrder={-2}>
            <planeGeometry args={[9, 9]} />
          </mesh>
        </Billboard>
        <mesh ref={plasma} material={plasmaMat} renderOrder={2}>
          <icosahedronGeometry args={[PLASMA_R * 1.03, 5]} />
        </mesh>
        <Cell shared={shared} still={still} />
        <mesh geometry={bolts.g} material={bolts.m} frustumCulled={false} renderOrder={3} visible={!still} />
        <group ref={shell}>
          <mesh geometry={plates} material={armorMat} frustumCulled={false} />
        </group>
        <group ref={outer} rotation={[0, 0.5, 0.18]}>
          <Ring spec={RINGS[2]} shared={shared} />
          <Pins from={2.04} to={2.25} axis="x" />
          <group ref={middle} rotation={[0.9, 0, 0]}>
            <Ring spec={RINGS[1]} shared={shared} />
            <Pins from={1.69} to={1.88} axis="y" />
            <group ref={inner} rotation={[0, 1.1, 0]}>
              <Ring spec={RINGS[0]} shared={shared} />
            </group>
          </group>
        </group>
        <group ref={dials}>
          <mesh material={dialMats[0]} rotation={[-Math.PI / 2 + 0.16, 0.1, 0]} renderOrder={1}>
            <planeGeometry args={[6.6, 6.6]} />
          </mesh>
          <mesh material={dialMats[1]} rotation={[-Math.PI / 2 - 0.5, -0.35, 0]} renderOrder={1}>
            <planeGeometry args={[5.7, 5.7]} />
          </mesh>
        </group>
      </group>
      <group ref={base} position={[0, FLOOR_Y + 0.06, 0]}>
        <mesh geometry={foot.metal} material={footMat} />
        <mesh geometry={foot.light} material={footLight} />
      </group>
    </>
  );
}

export { FLOOR_Y };
