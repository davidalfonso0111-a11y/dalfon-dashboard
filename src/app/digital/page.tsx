import type { Metadata } from "next";
import { BrandD } from "@/components/logo";
import { RequestForm } from "@/components/landing/request-form";
import { HeroScene } from "@/components/landing/hero-scene";
import { LandingMotion } from "@/components/landing/landing-motion";
import { SERVICES } from "@/lib/aanvragen/logic";

export const metadata: Metadata = {
  title: { absolute: "Dalfon Digital Technologies · Websites, apps en software op maat" },
  description:
    "Dalfon Digital bouwt websites, web-apps, dashboards, automatiseringen en AI-assistenten op maat. Beschrijf wat je nodig hebt en je krijgt antwoord per e-mail.",
  robots: { index: true, follow: true },
  openGraph: {
    title: "Dalfon Digital Technologies",
    description: "Websites, apps en software op maat. Building the future, digitally.",
    type: "website",
    locale: "nl_BE",
  },
};

const STEPS = [
  { title: "Je beschrijft wat je nodig hebt", text: "Via het formulier hieronder. Hoe concreter, hoe beter het voorstel." },
  { title: "Je krijgt een voorstel", text: "Met de aanpak, een planning en een prijs, zodat je weet waar je aan toe bent." },
  { title: "Ik bouw, jij kijkt mee", text: "Je ziet het resultaat groeien en kan onderweg bijsturen." },
];

export default async function LandingPage({ searchParams }: { searchParams: Promise<{ thema?: string }> }) {
  const { thema } = await searchParams;
  return (
    <div className="landing min-h-dvh" data-landing={thema === "licht" ? "light" : "dark"} suppressHydrationWarning>
      {/* Zet de beginstand van de animaties vóór de eerste weergave, zodat er niets flitst. Zonder JavaScript of bij minder beweging blijft alles gewoon zichtbaar. */}
      <script
        dangerouslySetInnerHTML={{
          __html: `(function(){var e=document.currentScript&&document.currentScript.parentElement;if(e&&!matchMedia("(prefers-reduced-motion: reduce)").matches){e.dataset.motion="on";setTimeout(function(){if(e.dataset.motion==="on")e.dataset.motion="off"},5000)}})()`,
        }}
      />
      <LandingMotion />
      <header data-hero className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <BrandD />
        <a
          href="#aanvraag"
          className="press inline-flex h-10 items-center rounded-lg border border-line-strong px-4 text-sm font-semibold hover:border-accent hover:bg-raised"
        >
          Aanvraag doen
        </a>
      </header>

      <main>
        <section className="relative overflow-hidden">
          <HeroScene />
          <div className="relative z-10 mx-auto max-w-6xl px-5 pb-12 pt-14 sm:px-8 sm:pb-28 sm:pt-24">
            <h1
              data-hero-title
              className="max-w-[13ch] font-display text-[44px] font-extrabold leading-[1.02] tracking-[-0.03em] sm:text-[68px] lg:text-[80px]"
            >
              Software die past bij hoe jij werkt.
            </h1>
            <p data-hero className="mt-7 max-w-[52ch] text-[17px] leading-relaxed text-muted sm:text-[19px]">
              Websites, apps en automatiseringen op maat van je zaak. Je werkt rechtstreeks met degene die het bouwt,
              zonder tussenlagen en zonder standaardpakket dat bijna past.
            </p>
            <div data-hero className="mt-9 flex flex-wrap gap-3">
              <a
                href="#aanvraag"
                className="press inline-flex h-12 items-center rounded-lg bg-accent px-6 text-[15px] font-semibold text-accent-ink shadow-[0_8px_24px_-10px_var(--color-accent)] hover:bg-accent-hover"
              >
                Aanvraag doen
              </a>
              <a
                href="#diensten"
                className="press inline-flex h-12 items-center rounded-lg border border-line-strong px-6 text-[15px] font-semibold hover:border-accent hover:bg-raised"
              >
                Bekijk wat ik bouw
              </a>
            </div>
          </div>
        </section>

        <section id="diensten" className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-24">
          <h2 data-reveal-title className="max-w-[18ch] font-display text-[30px] font-extrabold leading-tight sm:text-[40px]">
            Wat ik voor je kan bouwen
          </h2>
          <ul className="mt-10 border-b border-line-strong">
            {SERVICES.map((s) => (
              <li
                key={s.title}
                data-row
                className="relative grid gap-x-10 gap-y-3 py-7 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)_minmax(0,1fr)] md:py-8"
              >
                <span data-line aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-line-strong" />
                <h3 className="font-display text-[19px] font-bold leading-snug">{s.title}</h3>
                <p className="max-w-[48ch] text-[15.5px] leading-relaxed text-muted">{s.text}</p>
                <ul className="space-y-1.5 text-[14.5px]">
                  {s.points.map((p) => (
                    <li key={p} className="flex gap-2.5">
                      <span aria-hidden="true" className="mt-[9px] h-px w-3 shrink-0 bg-accent" />
                      {p}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </section>

        <section className="border-t border-line bg-shell">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1fr_1.4fr]">
            <h2 data-reveal-title className="max-w-[14ch] font-display text-[30px] font-extrabold leading-tight sm:text-[40px]">
              Zo gaat het in zijn werk
            </h2>
            <ol className="relative space-y-9 pl-8">
              <span aria-hidden="true" className="absolute bottom-0 left-0 top-0 w-px bg-line-strong" />
              <span data-progress aria-hidden="true" className="absolute bottom-0 left-0 top-0 w-px bg-accent" />
              {STEPS.map((s, i) => (
                <li key={s.title} data-step className="relative">
                  <span
                    data-dot
                    aria-hidden="true"
                    className="absolute -left-[45px] top-0 flex h-7 w-7 items-center justify-center rounded-full bg-accent font-display text-[13px] font-bold text-white"
                  >
                    {i + 1}
                  </span>
                  <h3 className="font-display text-[19px] font-bold leading-snug">{s.title}</h3>
                  <p className="mt-1.5 max-w-[48ch] text-[15.5px] leading-relaxed text-muted">{s.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="aanvraag" className="border-t border-line">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-[1fr_1.3fr]">
            <div>
              <h2 data-reveal-title className="max-w-[14ch] font-display text-[30px] font-extrabold leading-tight sm:text-[40px]">
                Vertel wat je nodig hebt
              </h2>
              <p className="mt-5 max-w-[44ch] text-[16.5px] leading-relaxed text-muted">
                Een korte beschrijving is genoeg. Ik lees elke aanvraag zelf en antwoord per e-mail. Een aanvraag doen is
                vrijblijvend.
              </p>
            </div>
            <div className="rounded-xl border border-line-strong bg-panel p-5 sm:p-8">
              <RequestForm />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line px-5 py-8 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-sm text-faint">
          <span>Dalfon Digital Technologies</span>
          <span>Building the future, digitally.</span>
        </div>
      </footer>
    </div>
  );
}
