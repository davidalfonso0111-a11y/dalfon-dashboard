"use client";

import { useEffect, useRef } from "react";
import { useDD } from "@/lib/digital/store";

const INTERACTIVE = "a, button, [role='switch'], input, select, textarea, label, [data-magnetic]";

/**
 * Eigen cursor in de vorm van een richtkruis. Alleen met een fijne muis en zonder "minder beweging";
 * anders blijft de gewone cursor. Wordt groter en draait boven iets klikbaars.
 */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useDD((s) => s.settings.reduceMotion);

  useEffect(() => {
    const el = ref.current;
    const root = document.querySelector<HTMLElement>(".dd");
    if (!el || !root) return;
    if (reduce || !window.matchMedia("(pointer: fine)").matches) {
      root.dataset.cursor = "off";
      el.style.display = "none";
      return;
    }
    let cancelled = false;
    let detach = () => {};
    void import("gsap").then(({ default: gsap }) => {
      if (cancelled) return;
      root.dataset.cursor = "on";
      el.style.display = "block";
      const xTo = gsap.quickTo(el, "x", { duration: 0.18, ease: "power3.out" });
      const yTo = gsap.quickTo(el, "y", { duration: 0.18, ease: "power3.out" });
      const move = (e: PointerEvent) => {
        xTo(e.clientX);
        yTo(e.clientY);
        gsap.to(el, { autoAlpha: 1, duration: 0.2, overwrite: "auto" });
      };
      const over = (e: PointerEvent) => {
        const hot = (e.target as Element | null)?.closest?.(INTERACTIVE);
        gsap.to(el.firstElementChild, { scale: hot ? 1.6 : 1, rotate: hot ? 45 : 0, duration: 0.3, ease: "power3.out" });
      };
      const out = () => gsap.to(el, { autoAlpha: 0, duration: 0.2 });
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerover", over, { passive: true });
      document.documentElement.addEventListener("pointerleave", out);
      detach = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerover", over);
        document.documentElement.removeEventListener("pointerleave", out);
      };
    });
    return () => {
      cancelled = true;
      detach();
      root.dataset.cursor = "off";
    };
  }, [reduce]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none fixed left-0 top-0 z-[80] hidden opacity-0"
      style={{ marginLeft: -18, marginTop: -18 }}
    >
      <svg width="36" height="36" viewBox="0 0 36 36" className="block">
        <circle cx="18" cy="18" r="9" fill="none" stroke="#00E5FF" strokeWidth="1.2" opacity="0.9" />
        <path d="M18 2v8M18 26v8M2 18h8M26 18h8" stroke="#00E5FF" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="18" cy="18" r="1.6" fill="#FFB547" />
      </svg>
    </div>
  );
}
