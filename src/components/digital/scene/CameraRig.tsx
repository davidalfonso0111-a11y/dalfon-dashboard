"use client";

import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { scene } from "@/lib/digital/sceneState";

/**
 * Camera volgt scene.cam* (intro en scroll) en kijkt naar scene.look*. Daarbovenop een lichte
 * muisparallax, die zacht meebeweegt en uit staat tijdens de intro of bij "minder beweging".
 */
export function CameraRig({ reduce }: { reduce: boolean }) {
  const camera = useThree((s) => s.camera);
  const pointer = useRef({ x: 0, y: 0 });
  const smooth = useRef({ x: 0, y: 0 });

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

  useFrame((_, delta) => {
    const k = 1 - Math.exp(-Math.min(delta, 0.1) * 2.5);
    const amount = reduce ? 0 : scene.parallax;
    smooth.current.x += (pointer.current.x * amount - smooth.current.x) * k;
    smooth.current.y += (pointer.current.y * amount - smooth.current.y) * k;
    camera.position.set(scene.camX + smooth.current.x * 0.45, scene.camY - smooth.current.y * 0.3, scene.camZ);
    camera.lookAt(scene.lookX, scene.lookY, 0);
    camera.rotateZ(scene.roll);
  });

  return null;
}
