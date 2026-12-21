"use client";

import { useEffect, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { useDD } from "@/lib/digital/store";
import { PROFILES, stepTier } from "@/lib/digital/quality";
import { CAMERA_FOV } from "@/lib/digital/introLayout";
import { scene } from "@/lib/digital/sceneState";
import { EnergyCore } from "../intro/EnergyCore";
import { CodeGlyphs, ParticleLogo } from "../intro/ParticleLogo";
import { Shockwave } from "../intro/Shockwave";
import { CameraRig } from "./CameraRig";
import { Effects } from "./Effects";

/** Meldt "klaar" na een paar gerenderde beelden: dan zijn shaders gecompileerd en het logo gesampled. */
function ReadySignal() {
  const frames = useRef(0);
  const setSceneReady = useDD((s) => s.setSceneReady);
  useFrame(() => {
    frames.current += 1;
    if (frames.current === 3) {
      scene.ready = true;
      setSceneReady();
    }
  });
  return null;
}

/**
 * De doorlopende 3D-scène achter de hele pagina: energiekern, deeltjes (datastorm en logo),
 * codeglyphs en schokgolf, met nabewerking. Wordt apart geladen (eigen chunk).
 */
export default function Experience() {
  const tier = useDD((s) => s.tier);
  const setTier = useDD((s) => s.setTier);
  const reduce = useDD((s) => s.settings.reduceMotion);
  const highQuality = useDD((s) => s.settings.highQuality);
  const setLoadProgress = useDD((s) => s.setLoadProgress);
  const profile = PROFILES[tier];
  const [visible, setVisible] = useState(true);

  // Niet renderen als het tabblad verborgen is.
  useEffect(() => {
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  // Kwaliteit pas bijsturen buiten de intro: anders wordt het logo midden in de animatie opnieuw opgebouwd.
  const adjust = (direction: "down" | "up") => {
    if (useDD.getState().intro !== "done") return;
    const next = stepTier(useDD.getState().tier, direction, highQuality);
    if (next !== useDD.getState().tier) setTier(next);
  };

  return (
    <Canvas
      aria-hidden="true"
      className="dd-canvas"
      style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }}
      dpr={profile.dpr}
      flat
      frameloop={visible ? "always" : "never"}
      gl={{ antialias: false, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: CAMERA_FOV, position: [0, 0, scene.camZ], near: 0.1, far: 80 }}
      onCreated={() => setLoadProgress(80)}
    >
      <color attach="background" args={["#04070D"]} />
      <PerformanceMonitor flipflops={3} onDecline={() => adjust("down")} onIncline={() => adjust("up")} onFallback={() => adjust("down")} />
      <CameraRig reduce={reduce} />
      <EnergyCore still={reduce} />
      <ParticleLogo count={profile.particles} />
      <CodeGlyphs count={tier === "low" ? 48 : 90} />
      <Shockwave />
      {profile.effects && <Effects multisampling={tier === "high" ? 4 : 0} />}
      <ReadySignal />
    </Canvas>
  );
}
