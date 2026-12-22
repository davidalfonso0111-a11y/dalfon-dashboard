"use client";

/* eslint-disable react-hooks/immutability --
   three.js-uniforms worden bewust per frame aangepast in useFrame. Zo werkt R3F. */

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import * as THREE from "three";
import { scene } from "@/lib/digital/sceneState";
import type { QualityProfile } from "@/lib/digital/quality";
import {
  dustFragment,
  dustVertex,
  floorFragment,
  floorVertex,
  glowVertex,
  hazeFragment,
  streamFragment,
  streamVertex,
} from "../../shaders/core";
import { brightest, FLOOR_Y } from "./Core";
import { seeded } from "./geometry";

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } as const;

/** Studiolampen die alleen in de weerspiegelingen te zien zijn: daardoor oogt het metaal echt. */
export function StudioLight() {
  return (
    <>
      <Environment frames={1} resolution={256}>
        <color attach="background" args={["#010204"]} />
        <Lightformer form="rect" intensity={7} color="#eef6ff" position={[-4, 5, 4]} scale={[5, 1.2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={9} color="#ffffff" position={[5, 2.5, 3]} scale={[0.35, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={4} color="#9fd4f5" position={[-6, 0, -1]} scale={[0.8, 7, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={5} color="#4fc4ef" position={[4, -1, -5]} scale={[6, 0.6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={5} color="#ff9a3d" position={[6, -3, 1]} scale={[2.4, 0.4, 1]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={3} color="#9fdcff" position={[0, 7, 0]} scale={3} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.35} color="#4a8fc0" position={[0, -6, 0]} scale={[9, 9, 1]} target={[0, 0, 0]} />
      </Environment>
      <directionalLight position={[4, 5, 6]} intensity={0.7} color="#e8f4ff" />
    </>
  );
}

/** De ruimte rond de kern: nevel, printplaatvloer, datastromen en zwevend stof. Alles beweegt altijd. */
export function Lab({ still, profile, noise }: { still: boolean; profile: QualityProfile; noise: THREE.Data3DTexture }) {
  const dpr = useThree((s) => s.viewport.dpr);
  const haze = useRef<THREE.Mesh>(null);
  const clock = useRef(20);
  const shared = useMemo(() => ({ uTime: { value: 20 }, uPower: { value: 0 } }), []);
  const flow = useMemo(() => ({ uTime: shared.uTime, uPower: { value: 0 } }), [shared]);

  const hazeMat = useMemo(
    () => new THREE.ShaderMaterial({ vertexShader: glowVertex, fragmentShader: hazeFragment, uniforms: { ...shared, uNoise: { value: noise } }, ...additive }),
    [shared, noise],
  );
  const floorMat = useMemo(
    () => new THREE.ShaderMaterial({ vertexShader: floorVertex, fragmentShader: floorFragment, uniforms: flow, side: THREE.DoubleSide, ...additive }),
    [flow],
  );
  const streams = useMemo(() => {
    const rand = seeded(91);
    const n = profile.streams;
    const from = new Float32Array(n * 3);
    const via = new Float32Array(n * 3);
    const to = new Float32Array(n * 3);
    const seed = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const a = rand() * Math.PI * 2;
      const r = 8 + rand() * 6;
      const y = (rand() - 0.35) * 7;
      from.set([Math.cos(a) * r, y, Math.sin(a) * r - 3], i * 3);
      const b = a + (rand() - 0.5) * 2.4;
      via.set([Math.cos(b) * 4.4, y * 0.2 + (rand() - 0.5) * 4, Math.sin(b) * 4.4], i * 3);
      const c = b + (rand() - 0.5) * 1.4;
      to.set([Math.cos(c) * 1.3, (rand() - 0.5) * 1.6, Math.sin(c) * 1.3], i * 3);
      seed.set([rand(), rand()], i * 2);
    }
    const plane = new THREE.PlaneGeometry(1, 2, 56, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute("position", plane.getAttribute("position"));
    g.setAttribute("uv", plane.getAttribute("uv"));
    g.setAttribute("aFrom", new THREE.InstancedBufferAttribute(from, 3));
    g.setAttribute("aVia", new THREE.InstancedBufferAttribute(via, 3));
    g.setAttribute("aTo", new THREE.InstancedBufferAttribute(to, 3));
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seed, 2));
    g.instanceCount = n;
    const m = new THREE.ShaderMaterial({ vertexShader: streamVertex, fragmentShader: streamFragment, uniforms: flow, side: THREE.DoubleSide, ...brightest });
    return { g, m };
  }, [profile.streams, flow]);
  const dust = useMemo(() => {
    const rand = seeded(5);
    const n = profile.dust;
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      pos.set([(rand() - 0.5) * 22, (rand() - 0.5) * 9, (rand() - 0.5) * 20 + 1], i * 3);
      seed.set([rand(), rand(), rand(), rand() ** 3], i * 4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
    return g;
  }, [profile.dust]);
  const dustMat = useMemo(
    () => new THREE.ShaderMaterial({ vertexShader: dustVertex, fragmentShader: dustFragment, uniforms: { ...shared, uPixelRatio: { value: 1 } }, ...additive }),
    [shared],
  );

  useFrame(({ camera }, delta) => {
    if (!still) clock.current += Math.min(delta, 0.1);
    shared.uTime.value = clock.current;
    const on = THREE.MathUtils.smoothstep(scene.lab, 0, 1);
    shared.uPower.value = on;
    flow.uPower.value = on * (1 - scene.coreDim * 0.45);
    dustMat.uniforms.uPixelRatio.value = dpr;
    // De nevel hangt altijd ver achter de kern, recht voor de camera.
    haze.current?.quaternion.copy(camera.quaternion);
    haze.current?.position.set(0, 0, -16).applyQuaternion(camera.quaternion).add(camera.position).addScaledVector(camera.up, 0);
  });

  return (
    <>
      <mesh ref={haze} material={hazeMat} renderOrder={-5} frustumCulled={false}>
        <planeGeometry args={[46, 26]} />
      </mesh>
      <mesh material={floorMat} rotation={[-Math.PI / 2, 0, 0]} position={[0, FLOOR_Y, 0]} renderOrder={-3}>
        <planeGeometry args={[70, 70]} />
      </mesh>
      <mesh geometry={streams.g} material={streams.m} frustumCulled={false} renderOrder={-1} />
      <points geometry={dust} material={dustMat} frustumCulled={false} renderOrder={4} />
    </>
  );
}
