"use client";

import { useEffect, useState } from "react";
import { telemetry } from "@/lib/digital/sceneState";

/** Echte meetwaarden voor de HUD: de tijd in Antwerpen en de beeldsnelheid van dit toestel. */
export function useAntwerpTime(locale: string) {
  const [now, setNow] = useState<string>("--:--:--");
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: "Europe/Brussels" });
    const tick = () => setNow(fmt.format(new Date()));
    const id = window.setInterval(tick, 1000);
    const first = window.setTimeout(tick, 0);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(first);
    };
  }, [locale]);
  return now;
}

export function useFps() {
  const [fps, setFps] = useState<number | null>(null);
  useEffect(() => {
    let raf = 0;
    let frames = 0;
    let last = performance.now();
    const loop = (t: number) => {
      frames++;
      if (t - last >= 1000) {
        setFps(Math.round((frames * 1000) / (t - last)));
        frames = 0;
        last = t;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);
  return fps;
}

/** Live waarden van de 3D-kern: de hoeken waaronder de 24-cel in vier dimensies draait en de stand van het pantser. */
export function useCoreTelemetry() {
  const [v, setV] = useState({ xw: "—", zw: "—", aperture: "—" });
  useEffect(() => {
    const deg = (r: number) => `${(((r * 180) / Math.PI) % 360).toFixed(1).padStart(5, "0")}°`;
    const id = window.setInterval(() => {
      if (document.hidden || telemetry.xw === 0) return;
      setV({ xw: deg(telemetry.xw), zw: deg(telemetry.zw), aperture: `${Math.round(telemetry.aperture * 100)}%` });
    }, 250);
    return () => window.clearInterval(id);
  }, []);
  return v;
}
