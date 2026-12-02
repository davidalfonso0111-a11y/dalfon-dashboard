"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Breedte van de grafiek in pixels, zodat tekst in de SVG altijd even groot blijft.
 * Eerst `fallback` (zelfde op server en browser), daarna de echte breedte.
 */
export function useChartWidth<T extends HTMLElement>(fallback = 600) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setWidth(Math.max(280, Math.round(el.getBoundingClientRect().width)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}
