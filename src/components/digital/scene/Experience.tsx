"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { useDD } from "@/lib/digital/store";
import { PROFILES, RELIEF, relieve } from "@/lib/digital/quality";
import { CAMERA_FOV } from "@/lib/digital/introLayout";
import { scene } from "@/lib/digital/sceneState";
import { CodeGlyphs, ParticleLogo } from "../intro/ParticleLogo";
import { Shockwave } from "../intro/Shockwave";
import { CameraRig } from "./CameraRig";
import { Core } from "./core/Core";
import { noiseTexture } from "./core/geometry";
import { Lab, StudioLight } from "./core/Lab";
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
 * Meet de beeldsnelheid na de intro. Haalt het toestel het niet, dan vraagt dit om een lichtere trap,
 * maar pas als de bezoeker even niet scrolt: de wissel zelf kost één beeld.
 */
function FrameGuard({ onSlow }: { onSlow: (averageMs: number) => void }) {
  const stats = useRef({ frames: -30, ms: 0, slow: 0 });
  const scrolled = useRef(0);
  useEffect(() => {
    const on = () => (scrolled.current = performance.now());
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useFrame((_, delta) => {
    if (useDD.getState().intro !== "done") return;
    const s = stats.current;
    s.frames += 1;
    if (s.frames <= 0) return;
    // Uitschieters (tabblad wisselen, pagina laden) tellen maar beperkt mee.
    s.ms += Math.min(delta * 1000, 100);
    if (s.frames >= 60) {
      s.slow = s.ms / s.frames;
      s.frames = 0;
      s.ms = 0;
    }
    if (s.slow > 0 && performance.now() - scrolled.current > 500) {
      const average = s.slow;
      s.slow = 0;
      onSlow(average);
    }
  });
  return null;
}

/**
 * De doorlopende 3D-scène achter de hele pagina: de kern in haar lab, deeltjes (datastorm en logo),
 * codeglyphs en schokgolf, met nabewerking. Wordt apart geladen (eigen chunk).
 */
export default function Experience() {
  const tier = useDD((s) => s.tier);
  const reduce = useDD((s) => s.settings.reduceMotion);
  const introDone = useDD((s) => s.intro === "done");
  const setLoadProgress = useDD((s) => s.setLoadProgress);
  const profile = PROFILES[tier];
  const noise = useMemo(() => noiseTexture(), []);
  const [visible, setVisible] = useState(true);

  // Niet renderen als het tabblad verborgen is.
  useEffect(() => {
    const onVis = () => setVisible(!document.hidden);
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const [level, setLevel] = useState(0);
  const relief = RELIEF[level];
  const locked = process.env.NODE_ENV !== "production" && typeof window !== "undefined" && window.location.search.includes("kwaliteit=vast");

  return (
    <Canvas
      aria-hidden="true"
      className="dd-canvas"
      // Vaste hoogte (lvh): anders verandert het canvas van maat telkens als de adresbalk op gsm schuift.
      style={{ position: "fixed", inset: "0 0 auto 0", height: "100lvh", zIndex: 0, pointerEvents: "none" }}
      resize={{ scroll: false, debounce: { scroll: 0, resize: 150 } }}
      dpr={profile.dpr.map((d) => d * relief.scale) as [number, number]}
      frameloop={visible ? "always" : "never"}
      gl={{ antialias: !profile.effects, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: CAMERA_FOV, position: [0, 0, scene.camZ], near: 0.1, far: 80 }}
      onCreated={() => setLoadProgress(80)}
    >
      <color attach="background" args={["#04070D"]} />
      <CameraRig reduce={reduce} />
      <StudioLight />
      <Lab still={reduce} profile={profile} noise={noise} />
      <Core still={reduce} profile={profile} noise={noise} />
      {/* Alleen nodig voor de intro; daarna weg uit het geheugen. */}
      {!introDone && (
        <>
          <ParticleLogo count={profile.particles} />
          <CodeGlyphs count={tier === "low" ? 48 : 90} />
          <Shockwave />
        </>
      )}
      {!locked && <FrameGuard onSlow={(ms) => setLevel((l) => relieve(l, ms))} />}
      {profile.effects && relief.effects && <Effects multisampling={4} />}
      <ReadySignal />
    </Canvas>
  );
}
