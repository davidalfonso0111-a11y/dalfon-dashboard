"use client";

/* eslint-disable react-hooks/immutability, react-hooks/purity --
   three.js-objecten (materialen, uniforms) worden bewust per frame aangepast in useFrame, en de
   willekeurige deeltjesposities worden één keer gemaakt in useMemo. Dat is hoe R3F werkt. */

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { FontLoader } from "three/examples/jsm/loaders/FontLoader.js";
import { TextGeometry } from "three/examples/jsm/geometries/TextGeometry.js";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { scene } from "@/lib/digital/sceneState";
import { introLogoPx, MARK_TRACKING_EM, pxPerUnit } from "@/lib/digital/introLayout";
import { glyphFragment, glyphVertex, particleFragment, particleVertex } from "../shaders/particles";
import orbitron from "./orbitron-dalfon.json";

type TypefaceJSON = { resolution: number; glyphs: Record<string, { ha: number }> };

/**
 * Punten op het oppervlak van "DALFON" (Orbitron Black, TextGeometry + MeshSurfaceSampler), met
 * dezelfde letterafstand als het woordmerk in de navbalk. De inkt wordt precies `targetWidth` breed.
 */
function sampleLogo(count: number, targetWidth: number): Float32Array {
  const data = orbitron as unknown as TypefaceJSON;
  const font = new FontLoader().parse(orbitron as never);
  // In deze eenheden is 1 em = 100/72 (conventie van typeface.json bij size 1).
  const em = 100 / 72;
  const parts: THREE.BufferGeometry[] = [];
  let x = 0;
  for (const ch of "DALFON") {
    const g = new TextGeometry(ch, { font, size: 1, depth: 0.12, curveSegments: 8, bevelEnabled: false });
    g.translate(x, 0, 0);
    parts.push(g);
    x += data.glyphs[ch].ha / data.resolution + MARK_TRACKING_EM * em;
  }
  const geo = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  geo.computeBoundingBox();
  geo.center();
  const box = geo.boundingBox!;
  const s = targetWidth / (box.max.x - box.min.x);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  const sampler = new MeshSurfaceSampler(mesh).build();
  const out = new Float32Array(count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    sampler.sample(p);
    out[i * 3] = p.x * s;
    out[i * 3 + 1] = p.y * s;
    out[i * 3 + 2] = p.z * s;
  }
  geo.dispose();
  mesh.material.dispose();
  return out;
}

/** Een willekeurige richting op de bol. */
function randomDir(v: THREE.Vector3) {
  const u = Math.random() * 2 - 1;
  const th = Math.random() * Math.PI * 2;
  const r = Math.sqrt(1 - u * u);
  return v.set(r * Math.cos(th), u, r * Math.sin(th));
}

export function ParticleLogo({ count }: { count: number }) {
  const { viewport, size, gl } = useThree();
  const points = useRef<THREE.Points>(null);

  // Logobreedte in wereldeenheden: dezelfde pixelbreedte als het HTML-woordmerk (zie introLayout).
  const logoWidth = useMemo(() => introLogoPx(size.width, size.height) / pxPerUnit(size.height), [size.width, size.height]);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const start = new Float32Array(count * 3);
    const dir = new Float32Array(count * 3);
    const rand = new Float32Array(count * 4);
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      randomDir(v).multiplyScalar(Math.cbrt(Math.random()) * 0.55);
      start.set([v.x, v.y, v.z], i * 3);
      randomDir(v);
      v.z *= 0.6; // de zwerm iets platter richting camera
      dir.set([v.x, v.y, v.z], i * 3);
      rand.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
    }
    const logo = sampleLogo(count, logoWidth);
    g.setAttribute("position", new THREE.BufferAttribute(start, 3));
    g.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
    g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
    g.setAttribute("aLogo", new THREE.BufferAttribute(logo, 3));
    g.setAttribute("aRand", new THREE.BufferAttribute(rand, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);
    return g;
  }, [count, logoWidth]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: particleVertex,
        fragmentShader: particleFragment,
        uniforms: {
          uTime: { value: 0 },
          uBurst: { value: 0 },
          uMorph: { value: 0 },
          uImplode: { value: 0 },
          uSize: { value: 30 },
          uPixelRatio: { value: 1 },
          uOpacity: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );

  useEffect(() => {
    scene.logoWidth = logoWidth;
  }, [logoWidth]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);

  useFrame((state) => {
    const u = material.uniforms;
    u.uTime.value = state.clock.elapsedTime;
    u.uBurst.value = scene.burst;
    u.uMorph.value = scene.morph;
    u.uImplode.value = scene.implode;
    u.uOpacity.value = scene.particles;
    u.uPixelRatio.value = gl.getPixelRatio();
    // kleinere scherm = iets kleinere punten
    u.uSize.value = Math.max(18, Math.min(34, viewport.width * 3.2));
    if (points.current) points.current.visible = scene.particles > 0.003;
  });

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />;
}

const GLYPHS = ["</>", "{ }", "=>", "def", "( )", "[ ]", "&&", "fn", "#", "0x1F", "::", "//"];

/** Codeglyphs die tussen de deeltjes meewervelen. */
export function CodeGlyphs({ count = 90 }: { count?: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const { camera } = useThree();

  const atlas = useMemo(() => {
    const cell = 128;
    const c = document.createElement("canvas");
    c.width = cell * GLYPHS.length;
    c.height = cell;
    const g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `600 56px "JetBrains Mono Variable", ui-monospace, monospace`;
    GLYPHS.forEach((t, i) => g.fillText(t, i * cell + cell / 2, cell / 2));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  const data = useMemo(() => {
    const v = new THREE.Vector3();
    return Array.from({ length: count }, () => {
      randomDir(v);
      v.z *= 0.5;
      return { dir: v.clone(), radius: 1.6 + Math.random() * 4.2, spin: (Math.random() - 0.5) * 0.4, scale: 0.18 + Math.random() * 0.2 };
    });
  }, [count]);

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1);
    const cells = new Float32Array(count);
    for (let i = 0; i < count; i++) cells[i] = i % GLYPHS.length;
    g.setAttribute("aCell", new THREE.InstancedBufferAttribute(cells, 1));
    return g;
  }, [count]);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: glyphVertex,
        fragmentShader: glyphFragment,
        uniforms: { uAtlas: { value: atlas }, uCols: { value: GLYPHS.length }, uOpacity: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [atlas],
  );

  const tmp = useMemo(() => new THREE.Object3D(), []);
  useFrame((state) => {
    const m = mesh.current;
    if (!m) return;
    material.uniforms.uOpacity.value = scene.glyphs;
    m.visible = scene.glyphs > 0.003;
    if (!m.visible) return;
    const t = state.clock.elapsedTime;
    data.forEach((d, i) => {
      const a = t * d.spin;
      const r = d.radius * scene.burst;
      tmp.position.set(
        (d.dir.x * Math.cos(a) - d.dir.z * Math.sin(a)) * r,
        d.dir.y * r + Math.sin(t * 0.6 + i) * 0.08,
        (d.dir.x * Math.sin(a) + d.dir.z * Math.cos(a)) * r,
      );
      tmp.quaternion.copy(camera.quaternion);
      tmp.scale.set(d.scale * 2, d.scale, 1);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={mesh} args={[geometry, material, count]} frustumCulled={false} />;
}
