"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Bloom, ChromaticAberration, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode, type ChromaticAberrationEffect } from "postprocessing";
import * as THREE from "three";
import { scene } from "@/lib/digital/sceneState";

const BASE_ABERRATION = 0.00022;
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
      {/* Alleen echt licht (feller dan wit) gloeit; metaal blijft scherp. */}
      <Bloom mipmapBlur intensity={0.6} luminanceThreshold={0.9} luminanceSmoothing={0.35} radius={0.72} />
      <ChromaticAberration ref={aberration} offset={OFFSET} radialModulation={false} modulationOffset={0} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette eskil={false} offset={0.22} darkness={0.75} />
    </EffectComposer>
  );
}
