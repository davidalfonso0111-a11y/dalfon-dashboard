"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Bloom, ChromaticAberration, EffectComposer, Vignette } from "@react-three/postprocessing";
import type { ChromaticAberrationEffect } from "postprocessing";
import * as THREE from "three";
import { scene } from "@/lib/digital/sceneState";

const BASE_ABERRATION = 0.00055;
const OFFSET = new THREE.Vector2(BASE_ABERRATION, BASE_ABERRATION);

/**
 * Nabewerking: bloom, een vleugje chromatische aberratie (sterker bij de schokgolf) en vignet.
 * De filmkorrel zit in CSS (.dd-scanlines), zodat ze ook zonder WebGL werkt en het zwart zwart blijft.
 */
export function Effects({ multisampling }: { multisampling: number }) {
  const aberration = useRef<ChromaticAberrationEffect>(null);
  useFrame(() => {
    const a = BASE_ABERRATION + scene.aberration * 0.006;
    aberration.current?.offset.set(a, a * 0.6);
  });
  return (
    <EffectComposer multisampling={multisampling} enableNormalPass={false}>
      <Bloom mipmapBlur intensity={1.15} luminanceThreshold={0.22} luminanceSmoothing={0.25} radius={0.75} />
      <ChromaticAberration ref={aberration} offset={OFFSET} radialModulation={false} modulationOffset={0} />
      <Vignette eskil={false} offset={0.22} darkness={0.75} />
    </EffectComposer>
  );
}
