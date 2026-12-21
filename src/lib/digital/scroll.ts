"use client";

import type Lenis from "lenis";

/** Het actieve Lenis-object (alleen als zacht scrollen aan staat), voor de rondleiding van de assistent. */
let current: Lenis | null = null;

export function setLenis(l: Lenis | null) {
  current = l;
}

/** Scroll naar een sectie: zacht via Lenis als dat kan, anders gewoon (of meteen bij minder beweging). */
export function scrollToSection(id: string, reduce = false) {
  const el = document.getElementById(id === "hero" ? "top" : id);
  if (!el) return;
  if (current && !reduce) current.scrollTo(el, { duration: 1.6 });
  else el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
}
