"use client";

import { useEffect, useRef, useState } from "react";

/** Splitst bv. "€ 4.820,50" in voorvoegsel, getal (nl-BE) en achtervoegsel. */
export function parseDisplayNumber(text: string): { pre: string; value: number; decimals: number; post: string } | null {
  const m = text.match(/^(.*?)(\d{1,3}(?:\.\d{3})*(?:,\d+)?|\d+(?:,\d+)?)(.*)$/);
  if (!m) return null;
  const [, pre, num, post] = m;
  const decimals = num.includes(",") ? num.split(",")[1].length : 0;
  const value = Number(num.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(value) ? { pre, value, decimals, post } : null;
}

/** Getal dat bij het laden optelt en bij een live wijziging doorrolt vanaf zijn vorige waarde. Respecteert prefers-reduced-motion. */
export function CountUp({ text, duration = 900 }: { text: string; duration?: number }) {
  const parsed = parseDisplayNumber(text);
  const [shown, setShown] = useState(text);
  const vorige = useRef(0);

  useEffect(() => {
    const van = vorige.current;
    if (parsed) vorige.current = parsed.value;
    if (!parsed || parsed.value === van || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(text);
      return;
    }
    const fmt = new Intl.NumberFormat("nl-BE", {
      minimumFractionDigits: parsed.decimals,
      maximumFractionDigits: parsed.decimals,
    });
    const t0 = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setShown(p < 1 ? `${parsed.pre}${fmt.format(van + (parsed.value - van) * eased)}${parsed.post}` : text);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
    // Alleen opnieuw tellen als de tekst echt verandert.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  return <span aria-label={text} data-geen-rol>{shown}</span>;
}
