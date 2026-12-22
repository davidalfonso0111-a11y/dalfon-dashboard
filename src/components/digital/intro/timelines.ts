"use client";

import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { TextPlugin } from "gsap/TextPlugin";
import { COMPANY } from "@/lib/digital/content";
import { sfx, startHum, stopHum } from "@/lib/digital/audio";
import { heroPose, scene } from "@/lib/digital/sceneState";
import {
  CAP_CENTER_EM,
  INK_SHIFT_EM,
  INTRO_CAM_Z,
  MARK_SUB_GAP_RATIO,
  MARK_SUB_RATIO,
  MARK_SUB_TRACKING_EM,
  MARK_TRACKING_EM,
  NAV_MARK_PX,
} from "@/lib/digital/introLayout";

gsap.registerPlugin(SplitText, TextPlugin);

/** De DOM-onderdelen die de intro aanstuurt: het intro-scherm zelf en de hero/navbalk eronder. */
export type IntroEls = {
  bg: HTMLElement;
  boot: HTMLElement;
  bootLines: { text: HTMLElement; ok: HTMLElement | null; value: string }[];
  frame: HTMLElement;
  mark: HTMLElement;
  markMain: HTMLElement;
  markSub: HTMLElement;
  tagline: HTMLElement;
  taglineText: HTMLElement;
};

function page() {
  const q = <T extends Element>(sel: string) => document.querySelector<T>(sel);
  return {
    navbar: q<HTMLElement>("[data-navbar]"),
    navMark: q<HTMLElement>("[data-nav-logo] > span"),
    navLogo: q<HTMLElement>("[data-nav-logo]"),
    title: q<HTMLElement>("[data-hero-title]"),
    items: gsap.utils.toArray<HTMLElement>("[data-hero-item]"),
    huds: gsap.utils.toArray<HTMLElement>('[data-hud="status"], [data-hud="globe"]'),
    ticker: q<HTMLElement>('[data-hud="ticker"]'),
    orb: q<HTMLElement>("[data-assistant-orb]"),
  };
}

/** Waar het woordmerk moet landen: bovenkant-midden van het logo in de navbalk. */
function navTarget(navMark: HTMLElement | null) {
  if (!navMark) return { x: 0, y: 20 };
  const r = navMark.getBoundingClientRect();
  return { x: r.left + r.width / 2 - window.innerWidth / 2, y: r.top };
}

/** Beginstand van de scène vóór de intro. */
function resetScene(camZ: number, roll: number) {
  Object.assign(scene, {
    core: 0,
    implode: 0,
    coreDim: 0,
    explode: 0,
    aperture: 1,
    lab: 0,
    particles: 0,
    burst: 0,
    morph: 0,
    glyphs: 0,
    shock: 0,
    aberration: 0,
    camX: 0,
    camY: 0,
    camZ,
    roll,
    lookX: 0,
    lookY: 0,
    lookZ: 0,
    scroll: 0,
    parallax: 0,
  });
}

/** De hero verschijnt: titel per regel uit een masker, daarna de rest en de HUD-panelen. */
function revealHero(tl: gsap.core.Timeline, at: number, split: SplitText | null, fast = false) {
  const p = page();
  if (p.title) tl.set(p.title, { autoAlpha: 1 }, at);
  if (split) tl.from(split.lines, { yPercent: 105, duration: fast ? 0.7 : 0.85, stagger: 0.08, ease: "power4.out" }, at);
  if (p.items.length)
    tl.fromTo(p.items, { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.6, stagger: 0.08, ease: "power3.out" }, at + 0.25);
  if (p.orb) tl.fromTo(p.orb, { autoAlpha: 0, scale: 0.4 }, { autoAlpha: 1, scale: 1, duration: 0.6, ease: "back.out(1.6)" }, at + 0.5);
}

function openHuds(tl: gsap.core.Timeline, at: number) {
  const p = page();
  p.huds.forEach((el, i) =>
    tl.fromTo(
      el,
      { autoAlpha: 0, clipPath: "inset(0% 50% 0% 50%)" },
      { autoAlpha: 1, clipPath: "inset(0% 0% 0% 0%)", duration: 0.6, ease: "power3.out" },
      at + i * 0.15,
    ),
  );
  if (p.ticker) tl.fromTo(p.ticker, { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, duration: 0.6, ease: "power3.out" }, at + 0.3);
}

/** Het woordmerk vliegt naar de navbalk; daar wordt het overgenomen door het echte logo. */
function flyToNav(tl: gsap.core.Timeline, el: IntroEls, at: number, fontPx: number, duration: number) {
  const p = page();
  tl.to(
    el.mark,
    {
      x: () => navTarget(p.navMark).x,
      y: () => navTarget(p.navMark).y,
      scale: NAV_MARK_PX / fontPx,
      duration,
      ease: "power3.inOut",
    },
    at,
  );
  if (p.navbar) tl.fromTo(p.navbar, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.45, ease: "none" }, at + duration * 0.45);
  if (p.navLogo) tl.set(p.navLogo, { visibility: "visible" }, at + duration);
  tl.set(el.mark, { autoAlpha: 0 }, at + duration);
}

function splitTitle(): SplitText | null {
  const title = page().title;
  if (!title) return null;
  return SplitText.create(title, { type: "lines", mask: "lines" });
}

/**
 * Volledige intro (~11 s): BOOT → IGNITION → DATASTORM → ASSEMBLY → HUD → TRANSITION.
 * Alles staat op één tijdlijn, zodat "Intro overslaan" gewoon naar het einde springt.
 */
export function fullTimeline(el: IntroEls, fontPx: number) {
  const H = window.innerHeight;
  const hero = heroPose();
  const split = splitTitle();
  const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });

  resetScene(12, 0.1);
  gsap.set(el.mark, { xPercent: -50, x: INK_SHIFT_EM * fontPx, y: H / 2 - CAP_CENTER_EM * fontPx, scale: 1, autoAlpha: 1 });
  gsap.set([el.markMain, el.markSub, el.frame, el.tagline], { autoAlpha: 0 });

  // 0–1,5 s BOOT: zwart scherm, terminalregels, lage bromtoon.
  tl.call(startHum, [], 0.05);
  el.bootLines.forEach((line, i) => {
    const at = 0.1 + i * 0.32;
    tl.call(sfx.tick, [], at);
    tl.to(line.text, { text: { value: line.value }, duration: 0.24, ease: "none" }, at);
    if (line.ok) tl.fromTo(line.ok, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.05 }, at + 0.27);
  });

  // 1,5–3,5 s IGNITION: de kern ontsteekt, camera rijdt in van z 12 naar 6 met een lichte rol.
  tl.to(el.boot, { autoAlpha: 0, duration: 0.35 }, 1.45);
  tl.to(el.bg, { autoAlpha: 0, duration: 0.7, ease: "power1.inOut" }, 1.5);
  tl.call(sfx.ignite, [], 1.5);
  tl.to(scene, { core: 1, duration: 1.85, ease: "power2.out" }, 1.5);
  tl.to(scene, { lab: 1, duration: 1.5 }, 1.7);
  tl.to(scene, { lab: 0.35, duration: 1 }, 3.9);
  tl.to(scene, { camZ: INTRO_CAM_Z, roll: 0, duration: 2, ease: "power2.inOut" }, 1.5);

  // 3,5–5,5 s DATASTORM: implosie, dan spat de kern uiteen in een zwerm deeltjes en codeglyphs.
  tl.call(stopHum, [0.5], 3.5);
  tl.to(scene, { implode: 1, duration: 0.42, ease: "power3.in" }, 3.5);
  tl.call(sfx.burst, [], 3.62);
  tl.set(scene, { particles: 1 }, 3.9);
  tl.to(scene, { core: 0, duration: 0.12, ease: "none" }, 3.9);
  tl.to(scene, { burst: 1, duration: 1.4, ease: "expo.out" }, 3.92);
  tl.to(scene, { aberration: 1, duration: 0.08, ease: "none" }, 3.92);
  tl.to(scene, { aberration: 0, duration: 0.7 }, 4.0);
  tl.to(scene, { glyphs: 1, duration: 0.5 }, 4.0);

  // 5,5–7,5 s ASSEMBLY: de zwerm vormt "DALFON", daaronder DIGITAL TECHNOLOGIES, en een schokgolf.
  tl.to(scene, { morph: 1, duration: 1.7, ease: "power3.inOut" }, 5.3);
  tl.to(scene, { glyphs: 0, duration: 0.6 }, 5.6);
  tl.fromTo(
    el.markSub,
    { autoAlpha: 0, letterSpacing: "1.1em" },
    { autoAlpha: 1, letterSpacing: `${MARK_SUB_TRACKING_EM}em`, duration: 1, ease: "expo.out" },
    6.55,
  );
  tl.call(sfx.shock, [], 6.85);
  tl.fromTo(scene, { shock: 0 }, { shock: 1, duration: 1.1, ease: "power2.out" }, 6.85);
  tl.to(scene, { aberration: 1.2, duration: 0.06, ease: "none" }, 6.85);
  tl.to(scene, { aberration: 0, duration: 0.6 }, 6.91);

  // 7,5–9,5 s HUD: kader met meetwaarden, panelen openen (dat worden de panelen van de hero), tagline typt.
  tl.call(sfx.open, [], 7.5);
  tl.fromTo(el.frame, { autoAlpha: 0, scale: 1.03 }, { autoAlpha: 1, scale: 1, duration: 0.5 }, 7.5);
  openHuds(tl, 7.6);
  tl.set(el.tagline, { autoAlpha: 1 }, 7.85);
  tl.to(el.taglineText, { text: { value: COMPANY.tagline }, duration: 1.25, ease: "none" }, 7.9);

  // 9,5–11 s TRANSITION: HTML-logo neemt het over van de deeltjes, vliegt naar de navbalk,
  // camera trekt terug, de kern komt gedimd terug achter de hero en de pagina wordt scrollbaar.
  tl.to(el.markMain, { autoAlpha: 1, duration: 0.3, ease: "none" }, 9.35);
  tl.to(scene, { particles: 0, duration: 0.45, ease: "power1.in" }, 9.45);
  tl.to([el.frame, el.tagline], { autoAlpha: 0, duration: 0.35 }, 9.6);
  tl.set(scene, { implode: 0 }, 9.3);
  tl.to(scene, { camX: hero.camX, camY: hero.camY, camZ: hero.camZ, lookX: hero.lookX, lookY: hero.lookY, duration: 1.6, ease: "power2.inOut" }, 9.4);
  tl.to(scene, { core: 1, duration: 1.6, ease: "power2.out" }, 9.4);
  tl.to(scene, { lab: 1, duration: 1.4 }, 9.5);
  flyToNav(tl, el, 9.7, fontPx, 1);
  revealHero(tl, 10.05, split);
  tl.to(scene, { parallax: 1, duration: 1 }, 10.4);
  tl.set({}, {}, 11);

  return { tl, split };
}

/** Korte intro (2 s) voor wie al eens geweest is: woordmerk, kern ontsteekt, alles op zijn plaats. */
export function shortTimeline(el: IntroEls, fontPx: number) {
  const H = window.innerHeight;
  const hero = heroPose();
  const split = splitTitle();
  const tl = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
  const markH = fontPx * (1 + MARK_SUB_GAP_RATIO + MARK_SUB_RATIO);

  resetScene(10.5, 0);
  scene.burst = 1;
  scene.morph = 1;
  gsap.set(el.mark, { xPercent: -50, x: INK_SHIFT_EM * fontPx, y: H / 2 - markH / 2, scale: 1, autoAlpha: 1 });
  gsap.set([el.boot, el.frame, el.tagline], { autoAlpha: 0 });

  tl.call(sfx.ok, [], 0.05);
  tl.fromTo(
    el.markMain,
    { autoAlpha: 0, letterSpacing: "0.5em" },
    { autoAlpha: 1, letterSpacing: `${MARK_TRACKING_EM}em`, duration: 0.55, ease: "expo.out" },
    0.05,
  );
  tl.fromTo(
    el.markSub,
    { autoAlpha: 0, letterSpacing: "1em" },
    { autoAlpha: 1, letterSpacing: `${MARK_SUB_TRACKING_EM}em`, duration: 0.6, ease: "expo.out" },
    0.15,
  );
  tl.to(el.bg, { autoAlpha: 0, duration: 0.6, ease: "power1.inOut" }, 0.3);
  tl.to(scene, { core: 1, duration: 1.7, ease: "power2.out" }, 0.2);
  tl.to(scene, { lab: 1, duration: 1.2 }, 0.3);
  tl.to(scene, { camX: hero.camX, camY: hero.camY, camZ: hero.camZ, lookX: hero.lookX, lookY: hero.lookY, duration: 1.7 }, 0.2);
  flyToNav(tl, el, 0.8, fontPx, 0.75);
  revealHero(tl, 0.95, split, true);
  openHuds(tl, 1.1);
  tl.to(scene, { parallax: 1, duration: 0.8 }, 1.2);
  tl.set({}, {}, 2);

  return { tl, split };
}
