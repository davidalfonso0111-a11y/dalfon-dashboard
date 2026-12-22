import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import { href, type Lang } from "@/lib/digital/i18n/routes";
import { UI } from "@/lib/digital/i18n/ui";
import { MagneticButton } from "../ui/MagneticButton";
import { GlobePanel, StatusPanel, Ticker } from "./HudPanels";
import { AssistantButton } from "./AssistantButton";
import { CssCore } from "./CssCore";

/** Hero: de energiekern staat erachter (3D), de HUD-panelen van de intro worden hier de hero-UI. */
export function Hero({ lang }: { lang: Lang }) {
  const t = PAGE_TEXT[lang].hero;
  const ui = UI[lang];
  return (
    <section id="top" data-pose="hero" className="relative flex min-h-[100svh] flex-col justify-end pb-24 pt-[44svh] lg:justify-center lg:pb-24 lg:pt-28">
      <CssCore />
      <div className="relative z-10 mx-auto w-full max-w-7xl px-5 sm:px-8">
        <div className="max-w-[36rem] text-left">
          <p data-hero-item className="dd-label mb-5 !text-dd-soft [text-shadow:0_1px_10px_rgb(4_7_13/1)]">
            <span className="text-dd-gold">●</span> {t.badge}
          </p>
          <h1 data-hero-title className="text-balance text-[clamp(34px,4.6vw,64px)] font-bold leading-[1.05] text-dd-text [text-shadow:0_2px_28px_rgb(4_7_13/0.95),0_0_2px_rgb(4_7_13/0.8)]">
            {ui.intro.tagline}
          </h1>
          <p data-hero-item className="mt-6 max-w-[48ch] text-[17px] leading-relaxed text-dd-soft [text-shadow:0_1px_14px_rgb(4_7_13/1)] sm:text-[18.5px]">
            {t.text}
          </p>
          <div data-hero-item className="mt-9 flex flex-wrap gap-3">
            <MagneticButton href={href(lang, "contact")}>{ui.start}</MagneticButton>
            <AssistantButton />
          </div>
        </div>
      </div>
      <div data-hud="status" className="absolute right-8 top-28 z-10 hidden xl:block">
        <StatusPanel />
      </div>
      <div data-hud="globe" className="absolute right-8 top-[324px] z-10 hidden xl:block">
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
