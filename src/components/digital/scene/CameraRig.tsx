"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { director, POSE_KEYS, sample, spring, type Pose } from "@/lib/digital/director";
import { scene } from "@/lib/digital/sceneState";
import { useDD } from "@/lib/digital/store";

const blank = (): Pose => ({ camX: 0, camY: 0, camZ: 0, lookX: 0, lookY: 0, lookZ: 0, coreDim: 0, explode: 0, aperture: 1, roll: 0 });

/**
 * Tijdens de intro volgt de camera de tijdlijn. Daarna bepaalt de scrollpositie een doel
 * (lib/digital/director) en veert alles daar elk beeld naartoe. Dit is de enige plek die de camera
 * buiten de intro beweegt. Daarbovenop een lichte muisparallax.
 */
export function CameraRig({ reduce }: { reduce: boolean }) {
  const camera = useThree((s) => s.camera);
  const pointer = useRef({ x: 0, y: 0 });
  const smooth = useRef({ x: 0, y: 0 });
  const target = useRef<Pose>(blank());
  const speed = useRef<Pose>({ ...blank(), aperture: 0 });
  const scrollSpeed = useRef(0);
  const veil = useRef<{ el: HTMLElement | null; shown: number }>({ el: null, shown: 0 });

  useEffect(() => {
    if (reduce) {
      pointer.current = { x: 0, y: 0 };
      return;
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, [reduce]);

  useFrame((_, raw) => {
    // Een lang beeld telt als een kort beeld: na een hapering loopt de beweging door in plaats van te springen.
    const dt = Math.min(raw, 1 / 24);
    if (useDD.getState().intro === "done" && director.stations.length > 0) {
      const y = window.scrollY;
      sample(director.stations, y, target.current);
      const turn = y / (window.innerHeight * 7);
      if (reduce) {
        Object.assign(scene, target.current);
        scene.scroll = 0;
      } else {
        for (const k of POSE_KEYS) [scene[k], speed.current[k]] = spring(scene[k], target.current[k], speed.current[k], 0.55, dt);
        [scene.scroll, scrollSpeed.current] = spring(scene.scroll, turn, scrollSpeed.current, 0.55, dt);
      }
    }
    // De sluier tussen kern en tekst (zie SceneMount): alleen opacity, dus gratis voor de browser.
    const v = veil.current;
    v.el ??= document.querySelector<HTMLElement>("[data-veil]");
    const veiled = Math.min(0.88, scene.coreDim);
    if (v.el && Math.abs(veiled - v.shown) > 0.004) {
      v.shown = veiled;
      v.el.style.opacity = veiled.toFixed(3);
    }
    const k = 1 - Math.exp(-dt * 2.5);
    const amount = reduce ? 0 : scene.parallax;
    smooth.current.x += (pointer.current.x * amount - smooth.current.x) * k;
    smooth.current.y += (pointer.current.y * amount - smooth.current.y) * k;
    camera.position.set(scene.camX + smooth.current.x * 0.45, scene.camY - smooth.current.y * 0.3, scene.camZ);
    camera.lookAt(scene.lookX, scene.lookY, scene.lookZ);
    camera.rotateZ(scene.roll);
  });

  return null;
}
