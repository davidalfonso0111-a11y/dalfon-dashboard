"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import gsap from "gsap";
import type { SplitText } from "gsap/SplitText";
import { COMPANY } from "@/lib/digital/content";
import { useSite } from "@/lib/digital/i18n/useSite";
import { useDD } from "@/lib/digital/store";
import { scene, settleScene } from "@/lib/digital/sceneState";
import { director, sample } from "@/lib/digital/director";
import { stopHum } from "@/lib/digital/audio";
import { introMarkFontPx } from "@/lib/digital/introLayout";
import { ensureIntroStyle, isIntroPath, removeIntroStyle } from "@/lib/digital/introBoot";
import { Wordmark } from "../Wordmark";
import { Loader } from "../ui/Loader";
import { fullTimeline, shortTimeline, type IntroEls } from "./timelines";

type Mode = "full" | "short" | "none";

/** Hoe lang we maximaal op de 3D-scène wachten. Daarna gaat de pagina open zonder (lange) intro. */
const MAX_WAIT_FULL = 7000;
const MAX_WAIT_SHORT = 1500;
/** De laadbalk verschijnt pas als het laden langer duurt dan dit (anders flitst ze kort). */
const LOADER_DELAY = 300;

const parseBoot = (line: string) => {
  const ok = line.endsWith(" OK");
  return { value: ok ? line.slice(0, -3) : line, ok };
};

declare global {
  interface Window {
    __ddIntro?: boolean;
    __ddIntroTl?: gsap.core.Timeline;
  }
}

function chooseMode(reduce: boolean, webgl: boolean, seen: boolean): Mode {
  const forced = new URLSearchParams(window.location.search).get("intro");
  if (forced === "uit" || reduce || !isIntroPath(window.location.pathname)) return "none";
  if (forced === "volledig") return webgl ? "full" : "short";
  if (forced === "kort") return "short";
  if (!webgl) return "short";
  return seen ? "short" : "full";
}

/**
 * Regie van de intro: kiest de versie (volledig, kort of geen), wacht op de 3D-scène met een
 * HUD-laadbalk, speelt de tijdlijn af en geeft de pagina daarna vrij. "Intro overslaan" en Escape
 * springen meteen naar het einde.
 */
export function Intro() {
  const { ui } = useSite();
  const boot = ui.intro.boot.map(parseBoot);
  const hydrated = useDD((s) => s.hydrated);
  const webgl = useDD((s) => s.webgl);
  const sceneReady = useDD((s) => s.sceneReady);
  const intro = useDD((s) => s.intro);
  const progress = useDD((s) => s.loadProgress);
  const [mode, setMode] = useState<Mode | null>(null);
  const [markPx, setMarkPx] = useState(120);
  const [showLoader, setShowLoader] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [fontsReady, setFontsReady] = useState(false);

  const root = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const splitRef = useRef<SplitText | null>(null);
  const finished = useRef(false);

  // Afsluiten: scène in eindstand, hero vrijgeven, scroll terug aan.
  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    stopHum(0.3);
    settleScene();
    // Op een binnenpagina (of verderop gescrold) meteen de juiste camerastand, zonder vlucht.
    if (director.stations.length > 0) sample(director.stations, window.scrollY, scene);
    splitRef.current?.revert();
    splitRef.current = null;
    // Op een binnenpagina bestaan de hero en de panelen niet.
    const panels = gsap.utils.toArray<HTMLElement>('[data-hud="status"], [data-hud="globe"]');
    if (panels.length > 0) gsap.set(panels, { clearProps: "clipPath" });
    gsap.set(gsap.utils.toArray("[data-navbar], [data-nav-logo], [data-hero-title], [data-hero-item], [data-hud], [data-assistant-orb]"), {
      autoAlpha: 1,
    });
    removeIntroStyle();
    document.documentElement.style.removeProperty("overflow");
    if ("scrollRestoration" in history) history.scrollRestoration = "auto";
    useDD.getState().setIntro("done", isIntroPath(window.location.pathname));
  }, []);

  const skip = useCallback(() => {
    const tl = tlRef.current;
    if (tl) tl.progress(1, true);
    finish();
  }, [finish]);

  // 1. Versie kiezen zodra instellingen en WebGL-check bekend zijn.
  useEffect(() => {
    if (!hydrated || webgl === null || mode !== null) return;
    window.__ddIntro = true;
    const s = useDD.getState();
    const m = chooseMode(s.settings.reduceMotion, webgl, s.shortIntro);
    // De keuze hangt af van window en localStorage, dus kan pas na hydratatie (eenmalig).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMode(m);
    if (m === "none") {
      finish();
      return;
    }
    ensureIntroStyle();
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    setMarkPx(introMarkFontPx(window.innerWidth, window.innerHeight));
    s.setIntro("loading");
    document.fonts.ready.then(() => setFontsReady(true));
  }, [hydrated, webgl, mode, finish]);

  // 2. Wachten op de scène, met laadbalk en een maximum.
  useEffect(() => {
    if (mode !== "full" && mode !== "short") return;
    const loader = window.setTimeout(() => setShowLoader(true), LOADER_DELAY);
    // Testhulp (?introT): op een machine zonder GPU mag het laden langer duren.
    if (process.env.NODE_ENV !== "production" && window.location.search.includes("introT")) return () => window.clearTimeout(loader);
    const max = window.setTimeout(() => setTimedOut(true), mode === "full" ? MAX_WAIT_FULL : MAX_WAIT_SHORT);
    return () => {
      window.clearTimeout(loader);
      window.clearTimeout(max);
    };
  }, [mode]);

  // 3. Afspelen zodra alles klaar is (of als het wachten te lang duurt).
  useEffect(() => {
    if (!mode || mode === "none" || tlRef.current || finished.current || !fontsReady) return;
    const ready = sceneReady || webgl === false;
    if (!ready && !timedOut) return;
    // Te lang gewacht op de volledige intro: pagina gewoon openen.
    if (!ready && mode === "full") {
      finish();
      return;
    }
    const r = root.current;
    if (!r) return;
    const q = <T extends HTMLElement>(sel: string) => r.querySelector<T>(sel)!;
    const els: IntroEls = {
      bg: q("[data-intro-bg]"),
      boot: q("[data-intro-boot]"),
      bootLines: Array.from(r.querySelectorAll<HTMLElement>("[data-boot-line]")).map((li, i) => ({
        text: li.querySelector<HTMLElement>("[data-boot-text]")!,
        ok: li.querySelector<HTMLElement>("[data-boot-ok]"),
        value: parseBoot(ui.intro.boot[i]).value,
      })),
      frame: q("[data-intro-frame]"),
      mark: q("[data-intro-mark]"),
      markMain: q("[data-intro-mark] [data-mark-main]"),
      markSub: q("[data-intro-mark] [data-mark-sub]"),
      tagline: q("[data-intro-tagline]"),
      taglineText: q("[data-intro-tagline-text]"),
      taglineValue: ui.intro.tagline,
    };
    setShowLoader(false);
    const { tl, split } = mode === "full" ? fullTimeline(els, markPx) : shortTimeline(els, markPx);
    tlRef.current = tl;
    splitRef.current = split;
    tl.eventCallback("onComplete", finish);
    useDD.getState().setIntro("playing");

    // Testhulp buiten productie: ?introT=4.2 bevriest de intro op dat moment.
    const t = process.env.NODE_ENV !== "production" ? new URLSearchParams(window.location.search).get("introT") : null;
    if (process.env.NODE_ENV !== "production") window.__ddIntroTl = tl;
    if (t !== null) tl.seek(parseFloat(t), true);
    else tl.play(0);
  }, [mode, sceneReady, webgl, timedOut, fontsReady, markPx, finish, ui]);

  // Toch naar een andere pagina (bijvoorbeeld met "vorige")? Dan stopt de intro.
  const path = usePathname();
  useEffect(() => {
    const phase = useDD.getState().intro;
    if (!isIntroPath(path) && (phase === "loading" || phase === "playing")) skip();
  }, [path, skip]);

  // Escape slaat de intro over.
  useEffect(() => {
    if (intro !== "loading" && intro !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [intro, skip]);

  // Opruimen bij het verlaten van de pagina.
  useEffect(
    () => () => {
      tlRef.current?.kill();
      splitRef.current?.revert();
    },
    [],
  );

  if (intro === "done") return null;

  return (
    <>
      <div ref={root} data-intro-root className="pointer-events-none fixed inset-0 z-50" aria-hidden="true">
        <div data-intro-bg className="absolute inset-0 bg-dd-bg" />

        {/* BOOT: terminalregels linksboven */}
        <div data-intro-boot className="absolute left-5 top-6 font-mono text-[12.5px] leading-6 text-dd-cyan sm:left-10 sm:top-10 sm:text-[13.5px]">
          <ul>
            {boot.map((line, i) => (
              <li key={i} data-boot-line>
                <span className="text-dd-muted">{">"} </span>
                <span data-boot-text />
                {line.ok && (
                  <span data-boot-ok className="invisible text-dd-gold">
                    {" "}
                    OK
                  </span>
                )}
              </li>
            ))}
          </ul>
          <span className="dd-intro-cursor" />
        </div>

        {/* HUD-kader met hoekmarkeringen en kleine meetwaarden */}
        <div data-intro-frame className="dd-corners dd-intro-frame invisible inset-4 sm:inset-6" style={{ position: "absolute" }}>
          <span className="dd-readout absolute left-4 top-3">DALFON OS · v1.0</span>
          <span className="dd-readout absolute right-4 top-3 hidden sm:block">SYS.READY</span>
          <span className="dd-readout absolute bottom-16 left-4">
            {COMPANY.lat.toFixed(4)}° N · {COMPANY.lon.toFixed(4)}° E
          </span>
          <span className="dd-readout absolute bottom-28 right-4 hidden sm:block">{ui.hud.city.toUpperCase()} · BE</span>
        </div>

        {/* Woordmerk in HTML: neemt het over van het deeltjeslogo en vliegt naar de navbalk */}
        <div data-intro-mark className="invisible absolute left-1/2 top-0 w-max origin-top whitespace-nowrap will-change-transform">
          <Wordmark px={markPx} />
        </div>

        {/* Tagline die typt onder het logo */}
        <p
          data-intro-tagline
          className="invisible absolute inset-x-4 text-center font-orbitron text-[clamp(14px,1.7vw,21px)] font-medium tracking-[0.06em] text-dd-text"
          style={{ top: `calc(50% + ${markPx * 1.45}px)` }}
        >
          <span data-intro-tagline-text />
          <span className="dd-intro-cursor" />
        </p>

        {showLoader && intro === "loading" && (
          <div className="absolute inset-0 grid place-items-center">
            <Loader progress={progress} label={ui.intro.loadingScene} title={ui.intro.loading} lines={ui.intro.lines} />
          </div>
        )}
      </div>
      {/* Altijd bereikbaar tijdens de intro; verborgen tot het inline script de intro aanzet. */}
      <div data-intro-root className="fixed bottom-5 right-5 z-[70] sm:bottom-20 sm:right-8">
        <button type="button" onClick={skip} className="dd-btn dd-btn-ghost !h-10 !px-4 !text-[13px]">
          {ui.intro.skip}
        </button>
      </div>
    </>
  );
}
