"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { director, poses, type PoseName } from "@/lib/digital/director";
import { useDD } from "@/lib/digital/store";

/**
 * Per pagina: meet waar de secties staan (voor de camera), laat blokken zacht verschijnen, zet
 * animaties buiten beeld stil en laat kaarten op grote schermen licht kantelen onder de muis.
 *
 * Scrollen zelf laten we helemaal aan de browser over. Die doet dat los van JavaScript, dus het
 * blijft vloeiend, ook als de 3D even zwaar is.
 */
export function PageDirector() {
  const path = usePathname();
  const intro = useDD((s) => s.intro);
  const reduce = useDD((s) => s.settings.reduceMotion);

  // Camerastanden. Opnieuw meten als de inhoud of de breedte verandert, niet als de adresbalk schuift.
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      const vh = window.innerHeight;
      const P = poses(window.innerWidth, vh);
      const els = Array.from(document.querySelectorAll<HTMLElement>("[data-pose]"));
      const max = document.documentElement.scrollHeight - vh;
      director.stations = els.map((el, i) => {
        const r = el.getBoundingClientRect();
        // Station bereikt als de bovenkant van de sectie een kwart onder de bovenrand staat.
        const at = i === 0 ? 0 : Math.min(max, r.top + window.scrollY - vh * 0.25);
        return { at, pose: P[el.dataset.pose as PoseName] };
      });
    };
    const later = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    measure();
    const main = document.querySelector("main");
    const ro = new ResizeObserver(later);
    if (main) ro.observe(main);
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width && window.matchMedia("(pointer: coarse)").matches) return;
      width = window.innerWidth;
      later();
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [path]);

  // Blokken onder de vouw verschijnen zacht (alleen opacity en transform, dus op de videokaart).
  useEffect(() => {
    if (intro !== "done" || reduce) return;
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-reveal]")).filter((el) => el.getBoundingClientRect().top > window.innerHeight * 0.92);
    els.forEach((el) => el.classList.add("dd-wait"));
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("dd-in");
          io.unobserve(e.target);
        }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      els.forEach((el) => el.classList.remove("dd-wait", "dd-in"));
    };
  }, [path, intro, reduce]);

  // Bewegende voorbeeldschermen staan stil zolang je ze niet ziet.
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-live]"));
    const io = new IntersectionObserver((entries) => entries.forEach((e) => e.target.toggleAttribute("data-paused", !e.isIntersecting)));
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [path]);

  useEffect(() => {
    if (reduce || !window.matchMedia("(pointer: fine)").matches) return;
    const offs = Array.from(document.querySelectorAll<HTMLElement>("[data-tilt]")).map((el) => {
      let box: DOMRect | null = null;
      const enter = () => (box = el.getBoundingClientRect());
      const move = (e: PointerEvent) => {
        if (!box) return;
        const x = (e.clientX - box.left) / box.width;
        const y = (e.clientY - box.top) / box.height;
        el.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 6}deg) rotateY(${(x - 0.5) * 8}deg)`;
        el.style.setProperty("--mx", `${x * 100}%`);
        el.style.setProperty("--my", `${y * 100}%`);
      };
      const leave = () => {
        box = null;
        el.style.transform = "";
      };
      el.addEventListener("pointerenter", enter);
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerleave", leave);
      return () => {
        el.removeEventListener("pointerenter", enter);
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerleave", leave);
        leave();
      };
    });
    return () => offs.forEach((f) => f());
  }, [path, reduce]);

  return null;
}
