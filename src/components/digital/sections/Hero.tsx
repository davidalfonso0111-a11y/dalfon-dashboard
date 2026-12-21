import { COMPANY } from "@/lib/digital/content";
import { MagneticButton } from "../ui/MagneticButton";
import { GlobePanel, StatusPanel, Ticker } from "./HudPanels";
import { AssistantButton } from "./AssistantButton";

/** Hero: de energiekern staat erachter (3D), de HUD-panelen van de intro worden hier de hero-UI. */
export function Hero() {
  return (
    <section id="top" data-section="hero" className="relative flex min-h-[100svh] flex-col justify-center pb-24 pt-28">
      {/* Kern in CSS voor toestellen zonder WebGL (met WebGL staat de echte 3D-kern hier). */}
      <div aria-hidden="true" data-css-core-hero className="dd-css-core pointer-events-none absolute left-1/2 top-[44%] -translate-x-1/2 -translate-y-1/2">
        <span className="dd-css-core-ring" />
        <span className="dd-css-core-ring" />
        <span className="dd-css-core-ring" />
      </div>
      <div className="relative z-10 mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p data-hero-item className="dd-label mb-5">
            <span className="text-dd-gold">●</span> Software op maat · {COMPANY.city}
          </p>
          <h1 data-hero-title className="text-[clamp(34px,6vw,72px)] font-bold leading-[1.05] text-dd-text [text-shadow:0_2px_28px_rgb(4_7_13/0.95),0_0_2px_rgb(4_7_13/0.8)]">
            {COMPANY.tagline}
          </h1>
          <p data-hero-item className="mx-auto mt-6 max-w-[56ch] text-[17px] leading-relaxed text-dd-muted [text-shadow:0_1px_14px_rgb(4_7_13/1)] sm:text-[18.5px]">
            {COMPANY.intro}
          </p>
          <div data-hero-item className="mt-9 flex flex-wrap justify-center gap-3">
            <MagneticButton href="#contact">Start een project</MagneticButton>
            <AssistantButton />
          </div>
        </div>
      </div>
      <div data-hud="status" className="absolute left-8 top-1/2 z-10 hidden -translate-y-1/2 xl:block">
        <StatusPanel />
      </div>
      <div data-hud="globe" className="absolute right-8 top-1/2 z-10 hidden -translate-y-1/2 xl:block">
        <GlobePanel />
      </div>
      <div data-hud="ticker" className="absolute inset-x-5 bottom-6 z-10 sm:inset-x-8">
        <div className="mx-auto max-w-7xl">
          <Ticker />
        </div>
      </div>
    </section>
  );
}
