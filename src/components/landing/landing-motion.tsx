"use client";

import { useEffect } from "react";

/**
 * Animaties op de landingspage (GSAP). Bewust weinig, elk met een reden:
 * - kop en intro komen één keer binnen, regel voor regel, samen met de 3D-intro;
 * - kopjes eronder onthullen zich als ze in beeld komen;
 * - de dienstenlijst tekent haar lijnen en licht op terwijl je scrolt;
 * - de tijdlijn vult zich naarmate je de stappen leest.
 * Bij "minder beweging" gebeurt er niets en staat alles meteen op zijn plek.
 */
export function LandingMotion() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".landing");
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let disposed = false;
    let cleanup = () => {};

    void (async () => {
      const [gsapMod, stMod, splitMod] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
        import("gsap/SplitText"),
      ]);
      if (disposed) return;
      const gsap = gsapMod.default;
      const { ScrollTrigger } = stMod;
      const { SplitText } = splitMod;
      gsap.registerPlugin(ScrollTrigger, SplitText);

      const q = <T extends HTMLElement>(sel: string) => Array.from(root.querySelectorAll<T>(sel));
      const heroH1 = q("[data-hero-title]");
      const heroRest = q("[data-hero]");
      const headings = q("[data-reveal-title]");
      const rows = q("[data-row]");
      const lines = q("[data-line]");
      const steps = q("[data-step]");
      const dots = q("[data-dot]");
      const progress = q("[data-progress]");

      // Eerst de beginstand vastzetten, dan pas de CSS-verberging loslaten: geen flits.
      gsap.set([...heroH1, ...heroRest, ...headings, ...rows, ...steps], { autoAlpha: 0 });
      gsap.set(lines, { scaleX: 0, transformOrigin: "left center" });
      gsap.set(dots, { scale: 0 });
      gsap.set(progress, { scaleY: 0, transformOrigin: "top center" });
      root.dataset.motion = "ready";

      await document.fonts.ready;
      if (disposed) return;

      const ctx = gsap.context(() => {
        const splits: InstanceType<typeof SplitText>[] = [];

        // Intro: kop regel voor regel omhoog uit een masker, daarna de rest.
        heroH1.forEach((el) => {
          splits.push(
            SplitText.create(el, {
              type: "lines",
              mask: "lines",
              autoSplit: true,
              onSplit(self) {
                gsap.set(el, { autoAlpha: 1 });
                return gsap.from(self.lines, { yPercent: 115, duration: 1, ease: "power4.out", stagger: 0.1, delay: 0.25 });
              },
            }),
          );
        });
        gsap.fromTo(
          heroRest,
          { autoAlpha: 0, y: 14 },
          { autoAlpha: 1, y: 0, duration: 0.7, ease: "power3.out", stagger: 0.1, delay: 0.55 },
        );

        // Kopjes: zelfde regel-voor-regel onthulling, zodra ze in beeld komen.
        headings.forEach((el) => {
          splits.push(
            SplitText.create(el, {
              type: "lines",
              mask: "lines",
              autoSplit: true,
              onSplit(self) {
                gsap.set(el, { autoAlpha: 1 });
                return gsap.from(self.lines, {
                  yPercent: 115,
                  duration: 0.85,
                  ease: "power4.out",
                  stagger: 0.08,
                  scrollTrigger: { trigger: el, start: "top 88%", once: true },
                });
              },
            }),
          );
        });

        // Dienstenlijst: lijn tekent zich, rij licht op.
        ScrollTrigger.batch(rows, {
          start: "top 90%",
          once: true,
          onEnter: (batch) => {
            const batchLines = batch.flatMap((r) => Array.from(r.querySelectorAll<HTMLElement>("[data-line]")));
            gsap.to(batchLines, { scaleX: 1, duration: 0.9, ease: "power3.inOut", stagger: 0.08 });
            gsap.to(batch, { autoAlpha: 1, duration: 0.7, ease: "power2.out", stagger: 0.08, delay: 0.15 });
          },
        });

        // Tijdlijn: de blauwe lijn groeit mee met het scrollen, elke stap en bol verschijnt als de lijn er is.
        const list = progress[0]?.parentElement;
        if (list) {
          gsap.to(progress, {
            scaleY: 1,
            ease: "none",
            scrollTrigger: { trigger: list, start: "top 70%", end: "bottom 65%", scrub: 0.4 },
          });
        }
        steps.forEach((step) => {
          const dot = step.querySelector<HTMLElement>("[data-dot]");
          ScrollTrigger.create({
            trigger: step,
            start: "top 72%",
            onEnter: () => {
              gsap.to(step, { autoAlpha: 1, duration: 0.6, ease: "power2.out" });
              if (dot) gsap.to(dot, { scale: 1, duration: 0.5, ease: "back.out(2)" });
            },
            onLeaveBack: () => {
              gsap.to(step, { autoAlpha: 0, duration: 0.3 });
              if (dot) gsap.to(dot, { scale: 0, duration: 0.25 });
            },
          });
        });

        return () => splits.forEach((s) => s.revert());
      }, root);

      cleanup = () => ctx.revert();
    })();

    return () => {
      disposed = true;
      cleanup();
      root.dataset.motion = "off";
    };
  }, []);

  return null;
}
