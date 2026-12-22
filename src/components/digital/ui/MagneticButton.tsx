"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { useDD } from "@/lib/digital/store";
import { sfx } from "@/lib/digital/audio";

/**
 * Knop of link die zachtjes naar de muis toe trekt. Op touchscreens en bij "minder beweging"
 * gewoon een normale knop.
 */
export function MagneticButton({
  children,
  href,
  onClick,
  variant = "primary",
  className = "",
  ariaLabel,
}: {
  children: ReactNode;
  href?: string;
  onClick?: () => void;
  variant?: "primary" | "ghost";
  className?: string;
  ariaLabel?: string;
}) {
  const ref = useRef<HTMLElement | null>(null);
  const reduce = useDD((s) => s.settings.reduceMotion);

  useEffect(() => {
    const el = ref.current;
    if (!el || reduce || window.matchMedia("(pointer: coarse)").matches) return;
    let cancelled = false;
    let detach = () => {};
    void import("gsap").then(({ default: gsap }) => {
      if (cancelled) return;
      const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
      const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        xTo((e.clientX - (r.left + r.width / 2)) * 0.3);
        yTo((e.clientY - (r.top + r.height / 2)) * 0.4);
      };
      const leave = () => {
        xTo(0);
        yTo(0);
      };
      const enter = () => sfx.hover();
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      el.addEventListener("pointerenter", enter);
      detach = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
        el.removeEventListener("pointerenter", enter);
        gsap.set(el, { x: 0, y: 0 });
      };
    });
    return () => {
      cancelled = true;
      detach();
    };
  }, [reduce]);

  const cls = `dd-btn ${variant === "primary" ? "dd-btn-primary" : "dd-btn-ghost"} ${className}`;
  const handle = () => {
    sfx.click();
    onClick?.();
  };

  if (href) {
    return (
      <Link prefetch ref={(n) => { ref.current = n; }} href={href} onClick={handle} className={cls} aria-label={ariaLabel}>
        {children}
      </Link>
    );
  }
  return (
    <button ref={(n) => { ref.current = n; }} type="button" onClick={handle} className={cls} aria-label={ariaLabel}>
      {children}
    </button>
  );
}
