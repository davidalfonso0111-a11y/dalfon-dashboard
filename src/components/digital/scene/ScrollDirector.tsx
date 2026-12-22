"use client";

import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { useDD, type SectionId } from "@/lib/digital/store";
import { heroPose, scene } from "@/lib/digital/sceneState";
import { setLenis } from "@/lib/digital/scroll";
import { CAMERA_FOV } from "@/lib/digital/introLayout";

gsap.registerPlugin(ScrollTrigger, SplitText);

type Pose = { camX: number; camY: number; camZ: number; lookX: number; lookY: number; coreDim: number; explode: number; aperture: number; roll: number };

/**
 * Waar de camera staat (en hoe fel de kern is) per sectie. De scène is één doorlopende ruimte.
 * Bij Diensten staat de kern achter de kaartencirkel, bij Tech stack achter de baan met labels
 * (op grote schermen in de rechterkolom).
 */
function poses(): Record<SectionId, Pose> {
  const wide = window.innerWidth >= 1024;
  const aspect = window.innerWidth / window.innerHeight;
  const halfW = (z: number) => z * Math.tan((CAMERA_FOV * Math.PI) / 360) * aspect;
  const h = heroPose();
  const stackShift = wide ? -halfW(10.5) * 0.5 : 0;
  return {
    hero: { camX: h.camX, camY: h.camY, camZ: h.camZ, lookX: h.lookX, lookY: h.lookY, coreDim: h.coreDim, explode: 0, aperture: 1, roll: 0 },
    // Diensten: de kern draait achter de kaarten, licht opengetrokken.
    diensten: { camX: 0, camY: 1.5, camZ: wide ? 10.6 : 17, lookX: 0, lookY: 1.05, coreDim: wide ? 0.45 : 0.7, explode: 0.22, aperture: 1, roll: 0.03 },
    // Op smalle schermen blijft de kern in het midden en verder weg: anders staat ze achter de tekst.
    werkwijze: wide
      ? { camX: 5.2, camY: 3.4, camZ: 10.5, lookX: -0.4, lookY: 1.5, coreDim: 0.3, explode: 0, aperture: 1.25, roll: -0.05 }
      : { camX: 0, camY: 1, camZ: 18, lookX: 0, lookY: 0, coreDim: 0.8, explode: 0, aperture: 1, roll: 0 },
    projecten: { camX: -4, camY: 3.4, camZ: 12.5, lookX: 0, lookY: 1.9, coreDim: 0.66, explode: 0, aperture: 1, roll: 0.03 },
    // Tech stack: volledig opengewerkt, zodat je alle lagen ziet.
    stack: { camX: stackShift, camY: 0.9, camZ: wide ? 10.5 : 19, lookX: stackShift, lookY: -0.05, coreDim: wide ? 0.12 : 0.8, explode: wide ? 1 : 0.6, aperture: 1.1, roll: 0 },
    contact: wide
      ? { camX: 3, camY: 1.2, camZ: 12, lookX: 2.4, lookY: 1.5, coreDim: 0.5, explode: 0, aperture: 0.5, roll: 0 }
      : { camX: 0, camY: 1, camZ: 20, lookX: 0, lookY: 0, coreDim: 0.85, explode: 0, aperture: 0.6, roll: 0 },
  };
}
const DECODE = "01<>/{}[]#*+=";
const ORDER: SectionId[] = ["hero", "diensten", "werkwijze", "projecten", "stack", "contact"];

/** Kaarten op een 3D-boog die meedraait met het scrollen: de buren staan schuin ernaast in beeld (alleen op grote schermen, met beweging). */
function servicesRing() {
  const stage = document.querySelector<HTMLElement>("[data-services-stage]");
  const ring = document.querySelector<HTMLElement>("[data-services-ring]");
  const cards = gsap.utils.toArray<HTMLElement>("[data-service]");
  const section = document.querySelector<HTMLElement>("#diensten");
  if (!stage || !ring || !section || cards.length === 0) return;
  const step = 42;
  const width = Math.min(380, window.innerWidth * 0.28);
  const radius = width * 1.62;
  const height = Math.max(...cards.map((c) => c.offsetHeight)) + 40;

  // Elke kaart draait om een punt `radius` achter zichzelf: zo staan ze samen op een cirkel.
  const origin = `50% 50% ${-radius}px`;
  gsap.set(ring, { display: "block", position: "relative", height, rotationY: 0, transformOrigin: origin });
  cards.forEach((card, i) =>
    gsap.set(card, { position: "absolute", top: 20, left: "50%", width, xPercent: -50, rotationY: i * step, transformOrigin: origin }),
  );

  const shade = () => {
    const rot = gsap.getProperty(ring, "rotationY") as number;
    cards.forEach((card, i) => {
      const a = (((i * step + rot) % 360) + 540) % 360 - 180; // -180..180, 0 = vooraan
      const front = Math.max(0, Math.cos((a * Math.PI) / 180));
      card.style.opacity = String(Math.abs(a) > 95 ? 0 : 0.25 + front ** 2 * 0.75);
      card.style.pointerEvents = front > 0.85 ? "auto" : "none";
    });
  };
  shade();
  gsap.to(ring, {
    rotationY: -step * (cards.length - 1),
    ease: "none",
    onUpdate: shade,
    scrollTrigger: { trigger: section, start: "top top", end: `+=${window.innerHeight * 1.8}`, pin: true, scrub: 1, anticipatePin: 1 },
  });

  // Focus met het toetsenbord op een kaart achteraan: draai haar naar voren.
  const focus = cards.map((card, i) => {
    const on = () => gsap.to(ring, { rotationY: -i * step, duration: 0.6, onUpdate: shade });
    card.addEventListener("focusin", on);
    return () => card.removeEventListener("focusin", on);
  });
  return () => {
    focus.forEach((off) => off());
    cards.forEach((card) => {
      card.style.removeProperty("opacity");
      card.style.removeProperty("pointer-events");
    });
  };
}

/** Lichte 3D-kanteling bij hover, met een fijne muis en als beweging aan staat. */
function tilt() {
  const offs: (() => void)[] = [];
  gsap.utils.toArray<HTMLElement>("[data-tilt]").forEach((el) => {
    gsap.set(el, { transformPerspective: 900 });
    const rx = gsap.quickTo(el, "rotationX", { duration: 0.5, ease: "power3" });
    const ry = gsap.quickTo(el, "rotationY", { duration: 0.5, ease: "power3" });
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      ry(((e.clientX - r.left) / r.width - 0.5) * 12);
      rx(-((e.clientY - r.top) / r.height - 0.5) * 10);
      // Lichtvlek onder de muis (digital.css)
      el.style.setProperty("--mx", `${e.clientX - r.left}px`);
      el.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    const leave = () => {
      rx(0);
      ry(0);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    offs.push(() => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    });
  });
  return () => offs.forEach((f) => f());
}

/**
 * Regie tijdens het scrollen: Lenis voor zacht scrollen, de camera vliegt van sectie naar sectie
 * door dezelfde 3D-scène, titels komen per regel binnen, de diensten draaien in een cirkel en het
 * lichtpad van de werkwijze loopt mee. Bij "minder beweging" blijft alles stil en gewoon leesbaar.
 */
export function ScrollDirector() {
  const intro = useDD((s) => s.intro);
  const reduce = useDD((s) => s.settings.reduceMotion);
  const setSection = useDD((s) => s.setSection);

  useEffect(() => {
    if (intro !== "done" || reduce) return;

    const lenis = new Lenis({ duration: 1.15, smoothWheel: true, anchors: { offset: 0 } });
    setLenis(lenis);
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    const splits: SplitText[] = [];
    const decoded: (() => void)[] = [];
    // Eerst de vastgepinde dienstencirkel: triggers lager op de pagina rekenen dan met de extra scrollruimte.
    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px)", () => servicesRing());
    mm.add("(pointer: fine)", () => tilt());
    const ctx = gsap.context(() => {
      // Camera: per sectie van de vorige naar de nieuwe stand.
      const P = poses();
      ORDER.slice(1).forEach((id, i) => {
        gsap.fromTo(scene, { ...P[ORDER[i]] }, {
          ...P[id],
          ease: "none",
          immediateRender: false,
          scrollTrigger: { trigger: `[data-section="${id}"]`, start: "top bottom", end: "top 15%", scrub: 1.2 },
        });
      });
      ScrollTrigger.create({ start: 0, end: "max", onUpdate: (self) => (scene.scroll = self.progress) });

      // Sectietitels: per regel uit een masker.
      gsap.utils.toArray<HTMLElement>("[data-reveal-title]").forEach((el) => {
        const split = SplitText.create(el, { type: "lines", mask: "lines" });
        splits.push(split);
        gsap.from(split.lines, {
          yPercent: 105,
          duration: 0.9,
          stagger: 0.08,
          ease: "power4.out",
          scrollTrigger: { trigger: el, start: "top 85%", once: true },
        });
      });

      // HUD-labels ontcijferen zichzelf als ze in beeld komen.
      gsap.utils.toArray<HTMLElement>("[data-decode]").forEach((el) => {
        const label = el.lastChild;
        const text = label?.textContent ?? "";
        if (!label || label.nodeType !== Node.TEXT_NODE) return;
        const p = { n: 0 };
        gsap.to(p, {
          n: text.length,
          duration: 0.9,
          ease: "none",
          scrollTrigger: { trigger: el, start: "top 88%", once: true },
          onUpdate: () => {
            const done = Math.floor(p.n);
            label.textContent = text.slice(0, done) + [...text.slice(done)].map((c) => (c.trim() ? DECODE[Math.floor(Math.random() * DECODE.length)] : c)).join("");
          },
          onComplete: () => void (label.textContent = text),
        });
        decoded.push(() => void (label.textContent = text));
      });

      // Werkwijze: het lichtpad loopt mee en de nodes lichten op.
      const process = document.querySelector("[data-process]");
      const light = document.querySelector("[data-process-light]");
      if (process && light) {
        const nodes = gsap.utils.toArray<HTMLElement>("[data-process-node]");
        gsap.fromTo(
          light,
          { scaleX: 0, scaleY: 0 },
          {
            scaleX: 1,
            scaleY: 1,
            ease: "none",
            scrollTrigger: {
              trigger: process,
              start: "top 70%",
              end: "bottom 60%",
              scrub: 0.8,
              onUpdate: (self) => nodes.forEach((n, i) => n.toggleAttribute("data-active", self.progress >= i / nodes.length)),
            },
          },
        );
      }

      // Projecten: de schermen zweven op verschillende diepte.
      gsap.utils.toArray<HTMLElement>("[data-project]").forEach((el, i) => {
        gsap.fromTo(el, { y: 40 + i * 30 }, { y: -20 - i * 15, ease: "none", scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true } });
      });
    });


    ScrollTrigger.sort();
    ScrollTrigger.refresh();
    if (process.env.NODE_ENV !== "production") Object.assign(window, { __ddScene: scene, __ddST: ScrollTrigger });

    return () => {
      ctx.revert();
      mm.revert();
      splits.forEach((s) => s.revert());
      decoded.forEach((reset) => reset());
      gsap.ticker.remove(raf);
      lenis.destroy();
      setLenis(null);
      // Terug naar de stand van de hero voor wie daarna "minder beweging" aanzet.
      Object.assign(scene, poses().hero);
    };
  }, [intro, reduce]);

  // Welke sectie is in beeld? (ook bij minder beweging: de assistent gebruikt dit)
  // Na het effect hierboven, zodat de vastgepinde dienstencirkel al meetelt.
  useEffect(() => {
    if (intro !== "done") return;
    const triggers = ORDER.map((id) => {
      const el = document.querySelector<HTMLElement>(`[data-section="${id}"]`);
      // Een vastgepinde sectie zit in een "pin-spacer": die is zo hoog als de hele pin.
      const spacer = el?.parentElement?.classList.contains("pin-spacer") ? el.parentElement : el;
      return ScrollTrigger.create({
        trigger: spacer,
        start: "top 55%",
        end: "bottom 55%",
        onToggle: (self) => {
          if (!self.isActive) return;
          setSection(id);
          // Minder beweging: geen vlucht, wel meteen de juiste stand, zodat de tekst leesbaar blijft.
          if (reduce) Object.assign(scene, poses()[id]);
        },
      });
    });
    return () => triggers.forEach((t) => t.kill());
  }, [intro, reduce, setSection]);

  return null;
}
