"use client";

import { useEffect, useRef } from "react";

/**
 * 3D-intro van de landingspage: het D uit het Dalfon-logo als echt 3D-object.
 * - Intro: het D draait in beeld en de witte balk schuift erin.
 * - Daarna: zweeft rustig en volgt de muis een beetje; bij scrollen draait het weg.
 * - Vangnet: zonder WebGL of bij "minder beweging" blijft het platte SVG-logo of één stilstaand beeld staan.
 * Three.js en GSAP worden pas geladen nadat de pagina getoond is, zodat tekst en formulier meteen werken.
 */

function FlatD() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" className="h-full w-full overflow-visible">
      <path d="M21 15h11a17 17 0 0 1 0 34H21z" fill="none" stroke="#2f6bff" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M21 32h14" stroke="var(--color-text)" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  );
}

export function HeroScene() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const flatRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const flat = flatRef.current;
    if (!wrap || !canvas || !flat) return;

    let disposed = false;
    let cleanup = () => {};
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Met animatie: het platte logo niet eerst tonen en dan wegspringen; het 3D-D draait zelf in beeld.
    // Lukt 3D niet, dan komt het platte logo alsnog tevoorschijn.
    const showFlat = () => {
      flat.style.visibility = "visible";
      flat.style.opacity = "1";
    };
    if (!reduced) flat.style.visibility = "hidden";

    void (async () => {
      const [THREE, { RoomEnvironment }, gsapMod, stMod] = await Promise.all([
        import("three"),
        import("three/examples/jsm/environments/RoomEnvironment.js"),
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]).catch(() => [] as never[]);
      if (disposed) return;
      if (!THREE) return showFlat();
      const gsap = gsapMod.default;
      const { ScrollTrigger } = stMod;
      gsap.registerPlugin(ScrollTrigger);

      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
      } catch {
        return showFlat(); // geen WebGL: het platte logo
      }

      const coarse = window.matchMedia("(pointer: coarse)").matches;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.75));
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const scene = new THREE.Scene();
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.55;

      const key = new THREE.DirectionalLight(0xffffff, 1.6);
      key.position.set(-30, 40, 60);
      scene.add(key);
      const rim = new THREE.DirectionalLight(0x6b9bff, 1.6);
      rim.position.set(40, -10, -30);
      scene.add(rim);

      // Het D: dezelfde maten als het logo (64x64), middelpunt in de oorsprong.
      const D_DEPTH = 9;
      const stroke = 2.75; // halve lijndikte van het logo
      const cx = -3; // x van het middelpunt van de boog
      const dPath = (o: number, target: InstanceType<typeof THREE.Path>) => {
        const R = 17 + o;
        const left = 21 - 35 - o;
        target.moveTo(left, -R);
        target.lineTo(cx, -R);
        target.absarc(cx, 0, R, -Math.PI / 2, Math.PI / 2, false);
        target.lineTo(left, R);
        target.lineTo(left, -R);
      };
      const outer = new THREE.Shape();
      dPath(stroke, outer);
      const hole = new THREE.Path();
      dPath(-stroke, hole);
      outer.holes.push(hole);
      const dGeo = new THREE.ExtrudeGeometry(outer, {
        depth: D_DEPTH,
        curveSegments: 56,
        bevelEnabled: true,
        bevelSize: 0.8,
        bevelThickness: 0.9,
        bevelSegments: 5,
      });
      dGeo.translate(0, 0, -D_DEPTH / 2);

      const barShape = new THREE.Shape();
      const bx = -16.75;
      const bw = 19.5;
      const bh = 5.5;
      const br = bh / 2;
      barShape.moveTo(bx + br, -bh / 2);
      barShape.lineTo(bx + bw - br, -bh / 2);
      barShape.absarc(bx + bw - br, 0, br, -Math.PI / 2, Math.PI / 2, false);
      barShape.lineTo(bx + br, bh / 2);
      barShape.absarc(bx + br, 0, br, Math.PI / 2, (Math.PI * 3) / 2, false);
      const barGeo = new THREE.ExtrudeGeometry(barShape, {
        depth: 3,
        curveSegments: 24,
        bevelEnabled: true,
        bevelSize: 0.5,
        bevelThickness: 0.6,
        bevelSegments: 4,
      });

      const textColor = getComputedStyle(wrap).getPropertyValue("--color-text").trim() || "#ffffff";
      const dMat = new THREE.MeshStandardMaterial({ color: 0x2f6bff, roughness: 0.34, metalness: 0 });
      const barMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(textColor), roughness: 0.38, metalness: 0.05 });
      const dMesh = new THREE.Mesh(dGeo, dMat);
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.z = D_DEPTH / 2 - 0.6;

      const group = new THREE.Group();
      group.add(dMesh, bar);
      scene.add(group);

      const camera = new THREE.PerspectiveCamera(28, 1, 1, 400);

      const resize = () => {
        const w = Math.max(wrap.clientWidth, 1);
        const h = Math.max(wrap.clientHeight, 1);
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        const needH = 30 / t; // D is 39,5 hoog; marge voor draaien
        const needW = 30 / (t * camera.aspect);
        camera.position.set(0, 0, Math.max(needH, needW));
        camera.updateProjectionMatrix();
      };
      resize();
      const ro = new ResizeObserver(() => {
        resize();
        if (!running) renderer.render(scene, camera);
      });
      ro.observe(wrap);

      // Toestand die GSAP aanstuurt; de renderlus zet dit om in positie en rotatie.
      const state = { introRot: reduced ? 0 : -Math.PI * 1.15, introScale: reduced ? 1 : 0.55, barX: reduced ? 0 : 16, scrollRot: 0, scrollY: 0 };
      const pointer = { x: 0, y: 0, sx: 0, sy: 0 };
      const onPointer = (e: PointerEvent) => {
        pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
      };
      if (!reduced && !coarse) window.addEventListener("pointermove", onPointer, { passive: true });

      const apply = (time: number) => {
        pointer.sx += (pointer.x - pointer.sx) * 0.06;
        pointer.sy += (pointer.y - pointer.sy) * 0.06;
        const float = reduced ? 0 : Math.sin(time * 0.0009) * 0.9;
        group.rotation.y = state.introRot - 0.32 + pointer.sx * 0.35 + state.scrollRot;
        group.rotation.x = pointer.sy * 0.18;
        group.rotation.z = reduced ? 0 : Math.sin(time * 0.0006) * 0.025;
        group.position.y = float + state.scrollY;
        group.scale.setScalar(state.introScale);
        bar.position.x = state.barX;
      };

      let running = false;
      let onScreen = true;
      const tick = (time: number) => {
        apply(time);
        renderer.render(scene, camera);
      };
      const sync = () => {
        const should = !reduced && onScreen && !document.hidden;
        if (should && !running) {
          renderer.setAnimationLoop(tick);
          running = true;
        } else if (!should && running) {
          renderer.setAnimationLoop(null);
          running = false;
        }
      };
      const io = new IntersectionObserver(([entry]) => {
        onScreen = entry.isIntersecting;
        sync();
      });
      io.observe(wrap);
      document.addEventListener("visibilitychange", sync);

      // Eerste beeld, dan het platte logo wegfaden en het 3D-beeld tonen.
      tick(0);
      sync();
      gsap.to(canvas, { autoAlpha: 1, duration: reduced ? 0 : 0.4 });
      gsap.to(flat, { autoAlpha: 0, duration: reduced ? 0 : 0.2 });

      const ctx = gsap.context(() => {
        if (reduced) return;
        const tl = gsap.timeline({ delay: 0.15 });
        tl.to(state, { introRot: 0, introScale: 1, duration: 1.8, ease: "power3.out" })
          .to(state, { barX: 0, duration: 0.9, ease: "back.out(1.5)" }, 0.8);
        gsap.to(state, {
          scrollRot: -Math.PI * 0.55,
          scrollY: 6,
          ease: "none",
          scrollTrigger: { trigger: wrap.parentElement ?? wrap, start: "top top", end: "bottom top", scrub: 0.6 },
        });
      }, wrap);

      cleanup = () => {
        ctx.revert();
        ro.disconnect();
        io.disconnect();
        document.removeEventListener("visibilitychange", sync);
        window.removeEventListener("pointermove", onPointer);
        renderer.setAnimationLoop(null);
        dGeo.dispose();
        barGeo.dispose();
        dMat.dispose();
        barMat.dispose();
        envTex.dispose();
        pmrem.dispose();
        renderer.dispose();
      };
    })();

    return () => {
      disposed = true;
      cleanup();
    };
  }, []);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="pointer-events-none relative mx-auto mt-4 h-[300px] w-full max-w-[420px] sm:absolute sm:inset-y-0 sm:right-0 sm:mt-0 sm:h-auto sm:w-[52%] sm:max-w-none"
    >
      <div ref={flatRef} data-flat-d className="absolute inset-0 flex items-center justify-center p-8 sm:p-16">
        <FlatD />
      </div>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" style={{ opacity: 0, visibility: "hidden" }} />
    </div>
  );
}
