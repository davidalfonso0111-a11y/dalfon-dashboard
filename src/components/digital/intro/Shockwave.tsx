"use client";

/* eslint-disable react-hooks/immutability, react-hooks/purity --
   three.js-objecten (materialen, uniforms) worden bewust per frame aangepast in useFrame, en de
   willekeurige deeltjesposities worden één keer gemaakt in useMemo. Dat is hoe R3F werkt. */

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { scene } from "@/lib/digital/sceneState";
import { glowVertex } from "../shaders/core";
import { shockFragment } from "../shaders/particles";

/** Schokgolfring die door het beeld trekt als het logo compleet is. */
export function Shockwave() {
  const ref = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: glowVertex,
        fragmentShader: shockFragment,
        uniforms: { uProgress: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  useFrame(() => {
    material.uniforms.uProgress.value = scene.shock;
    if (ref.current) ref.current.visible = scene.shock > 0.001 && scene.shock < 0.999;
  });
  return (
    <mesh ref={ref} material={material} position={[0, 0, 0.5]}>
      <planeGeometry args={[22, 22]} />
    </mesh>
  );
}
