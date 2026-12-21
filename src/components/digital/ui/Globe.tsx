"use client";

import { useEffect, useRef } from "react";
import { useDD } from "@/lib/digital/store";

/**
 * Draaiende wireframe-aarde (2D-canvas, orthografische projectie) met een pulserend punt op Antwerpen.
 * Licht genoeg voor elke gsm; staat stil bij "minder beweging" en pauzeert buiten beeld.
 */
export function Globe({ lat, lon, size = 150 }: { lat: number; lon: number; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduce = useDD((s) => s.settings.reduceMotion);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const g = canvas.getContext("2d");
    if (!g) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    g.scale(dpr, dpr);
    const R = size / 2 - 6;
    const c = size / 2;
    const tilt = (23 * Math.PI) / 180;
    const rad = Math.PI / 180;

    const project = (la: number, lo: number, rot: number) => {
      const phi = la * rad;
      const lam = lo * rad + rot;
      const x = Math.cos(phi) * Math.sin(lam);
      let y = Math.sin(phi);
      let z = Math.cos(phi) * Math.cos(lam);
      // kanteling rond de x-as, zodat Europa goed in beeld komt
      const y2 = y * Math.cos(tilt) - z * Math.sin(tilt);
      const z2 = y * Math.sin(tilt) + z * Math.cos(tilt);
      y = y2;
      z = z2;
      return { x: c + x * R, y: c - y * R, z };
    };

    let raf = 0;
    let visible = true;
    const start = performance.now();
    const draw = (now: number) => {
      const t = (now - start) / 1000;
      const rot = reduce ? -lon * rad : -lon * rad + Math.sin(t * 0.25) * 0.9;
      g.clearRect(0, 0, size, size);
      g.lineWidth = 0.8;
      // rand
      g.strokeStyle = "rgba(0,229,255,0.55)";
      g.beginPath();
      g.arc(c, c, R, 0, Math.PI * 2);
      g.stroke();
      // breedtegraden en meridianen (alleen de voorkant)
      const line = (pts: { x: number; y: number; z: number }[]) => {
        let pen = false;
        g.beginPath();
        for (const p of pts) {
          if (p.z < 0) {
            pen = false;
            continue;
          }
          if (pen) g.lineTo(p.x, p.y);
          else g.moveTo(p.x, p.y);
          pen = true;
        }
        g.stroke();
      };
      g.strokeStyle = "rgba(0,229,255,0.22)";
      for (let la = -60; la <= 60; la += 30) {
        const pts = [];
        for (let lo = -180; lo <= 180; lo += 6) pts.push(project(la, lo, rot));
        line(pts);
      }
      for (let lo = -180; lo < 180; lo += 30) {
        const pts = [];
        for (let la = -90; la <= 90; la += 6) pts.push(project(la, lo, rot));
        line(pts);
      }
      // Antwerpen
      const p = project(lat, lon, rot);
      if (p.z > 0) {
        const pulse = reduce ? 0.5 : (t * 0.8) % 1;
        g.strokeStyle = `rgba(255,181,71,${1 - pulse})`;
        g.lineWidth = 1.2;
        g.beginPath();
        g.arc(p.x, p.y, 3 + pulse * 12, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = "#FFB547";
        g.beginPath();
        g.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
        g.fill();
      }
      if (!reduce && visible && !document.hidden) raf = requestAnimationFrame(draw);
    };
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    });
    io.observe(canvas);
    const onVis = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [lat, lon, size, reduce]);

  return <canvas ref={ref} aria-hidden="true" style={{ width: size, height: size }} />;
}
