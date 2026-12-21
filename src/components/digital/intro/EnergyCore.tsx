"use client";

/* eslint-disable react-hooks/immutability --
   three.js-objecten (materialen, uniforms) worden bewust per frame aangepast in useFrame, en de
   willekeurige deeltjesposities worden één keer gemaakt in useMemo. Dat is hoe R3F werkt. */

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Billboard } from "@react-three/drei";
import * as THREE from "three";
import { scene } from "@/lib/digital/sceneState";
import { coreFragment, coreVertex, glowFragment, glowVertex } from "../shaders/core";

const CYAN = new THREE.Color("#00E5FF");
const GOLD = new THREE.Color("#FFB547");
const BLUE = new THREE.Color("#3B82F6");

/**
 * Originele energiekern: een gloeiende bol met lichtbogen (noise-shader), drie concentrische ringen
 * op verschillende assen en een zachte gloed. Grootte en helderheid volgen scene.core / implode / coreDim.
 */
export function EnergyCore({ still = false }: { still?: boolean }) {
  const group = useRef<THREE.Group>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);

  const coreMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: coreVertex,
        fragmentShader: coreFragment,
        uniforms: { uTime: { value: 0 }, uPower: { value: 1 }, uCyan: { value: CYAN }, uGold: { value: GOLD } },
      }),
    [],
  );
  const glowMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: glowVertex,
        fragmentShader: glowFragment,
        uniforms: { uPower: { value: 1 }, uColor: { value: CYAN } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  const ringMats = useMemo(
    () =>
      [CYAN, BLUE, GOLD].map(
        (c, i) =>
          new THREE.MeshBasicMaterial({
            color: c.clone().multiplyScalar(i === 2 ? 1.6 : 2.2),
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          }),
      ),
    [],
  );

  useFrame((state, delta) => {
    const t = still ? 2 : state.clock.elapsedTime;
    const on = scene.core * (1 - scene.implode * 0.85);
    const power = Math.max(0, on) * (1 - scene.coreDim * 0.75);
    coreMat.uniforms.uTime.value = t;
    coreMat.uniforms.uPower.value = (0.35 + power * 0.9) * (1 - scene.coreDim * 0.55);
    glowMat.uniforms.uPower.value = power;
    if (group.current) {
      const s = Math.max(0.0001, on) * (1 + Math.sin(t * 2.1) * 0.015);
      group.current.scale.setScalar(s);
      group.current.visible = on > 0.002;
      // Draait langzaam mee met het scrollen door de pagina.
      group.current.rotation.y = scene.scroll * Math.PI * 1.2;
    }
    const speeds = [0.55, -0.4, 0.3];
    rings.current.forEach((r, i) => {
      if (!r) return;
      if (!still) {
        r.rotation.z += delta * speeds[i] * (1 + scene.implode * 6);
        r.rotation.x += delta * speeds[i] * 0.35;
      }
      (r.material as THREE.MeshBasicMaterial).opacity = 0.85 * power;
    });
  });

  return (
    <group ref={group}>
      <mesh material={coreMat}>
        <icosahedronGeometry args={[0.62, 24]} />
      </mesh>
      {[
        { r: 1.05, tube: 0.012, rot: [Math.PI / 2.4, 0.2, 0] },
        { r: 1.3, tube: 0.009, rot: [0.3, Math.PI / 2.6, 0.4] },
        { r: 1.55, tube: 0.007, rot: [-0.6, -0.3, 1.1] },
      ].map((ring, i) => (
        <mesh
          key={i}
          ref={(m) => {
            rings.current[i] = m;
          }}
          rotation={ring.rot as [number, number, number]}
          material={ringMats[i]}
        >
          <torusGeometry args={[ring.r, ring.tube, 8, 160]} />
        </mesh>
      ))}
      <Billboard>
        <mesh material={glowMat}>
          <planeGeometry args={[5.2, 5.2]} />
        </mesh>
      </Billboard>
    </group>
  );
}
