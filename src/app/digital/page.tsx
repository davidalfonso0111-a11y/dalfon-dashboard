import type { Metadata } from "next";
import { Brand } from "@/components/logo";
import { RequestForm } from "@/components/landing/request-form";
import { SERVICES } from "@/lib/aanvragen/logic";

export const metadata: Metadata = {
  title: { absolute: "Dalfon Digital Technologies · Websites, apps en software op maat" },
  description:
    "Dalfon Digital bouwt websites, web-apps, dashboards, automatiseringen en AI-assistenten op maat. Dien je aanvraag in en je hoort snel van ons.",
  robots: { index: true, follow: true },
  openGraph: {
    title: "Dalfon Digital Technologies",
    description: "Websites, apps en software op maat. Building the future, digitally.",
    type: "website",
    locale: "nl_BE",
  },
};

const STEPS = [
  { title: "Je vertelt wat je nodig hebt", text: "Via het formulier hieronder, zo concreet als je kan." },
  { title: "Ik antwoord met een voorstel", text: "Met een duidelijke aanpak, planning en prijs, zonder verrassingen." },
  { title: "Ik bouw en jij volgt mee", text: "Je ziet het resultaat groeien en kan onderweg bijsturen." },
];

export default function LandingPage() {
  return (
    <div data-theme="dark" className="min-h-dvh bg-ink text-text">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Brand />
        <a
          href="#aanvraag"
          className="press inline-flex h-10 items-center rounded-lg border border-line-strong px-4 text-sm font-medium hover:border-accent hover:bg-raised"
        >
          Aanvraag doen
        </a>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pb-24 sm:pt-20">
          <p className="eyebrow mb-4">Dalfon Digital Technologies</p>
          <h1 className="max-w-3xl font-display text-[38px] font-extrabold leading-[1.05] tracking-[-0.03em] sm:text-[60px]">
            Software en apps, gebouwd <span className="text-accent-2">precies zoals jij ze nodig hebt</span>.
          </h1>
          <p className="mt-6 max-w-2xl text-[17px] leading-relaxed text-muted sm:text-[19px]">
            Geen standaardpakket dat bijna past. Ik bouw websites, apps, dashboards en automatiseringen op maat van je
            zaak, snel en met een vaste aanpak.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a
              href="#aanvraag"
              className="press inline-flex h-12 items-center rounded-lg bg-accent px-6 text-[15px] font-semibold text-accent-ink shadow-[0_8px_20px_-10px_var(--color-accent)] hover:bg-accent-hover"
            >
              Vraag je project aan
            </a>
            <a href="#diensten" className="press inline-flex h-12 items-center rounded-lg border border-line-strong px-6 text-[15px] font-medium hover:border-accent hover:bg-raised">
              Bekijk de diensten
            </a>
          </div>
        </section>

        <section id="diensten" className="border-t border-line bg-shell py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-5 sm:px-8">
            <p className="eyebrow mb-3">Diensten</p>
            <h2 className="font-display text-[28px] font-extrabold tracking-[-0.02em] sm:text-[36px]">Wat ik vandaag voor je kan maken</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {SERVICES.map((s) => (
                <li key={s.title} className="rounded-2xl border border-line bg-panel p-5 sm:p-6">
                  <h3 className="font-display text-[18px] font-bold">{s.title}</h3>
                  <p className="mt-2 text-[14.5px] leading-relaxed text-muted">{s.text}</p>
                  <ul className="mt-4 space-y-1.5 text-sm">
                    {s.points.map((p) => (
                      <li key={p} className="flex gap-2">
                        <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-accent-2" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <p className="eyebrow mb-3">Zo werkt het</p>
          <ol className="mt-4 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-line p-5 sm:p-6">
                <span className="font-mono text-sm text-accent-2">0{i + 1}</span>
                <h3 className="mt-2 font-display text-[17px] font-bold">{s.title}</h3>
                <p className="mt-1.5 text-[14.5px] text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="aanvraag" className="border-t border-line bg-shell py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:px-8 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <p className="eyebrow mb-3">Aanvraag</p>
              <h2 className="font-display text-[28px] font-extrabold tracking-[-0.02em] sm:text-[36px]">Vertel wat je nodig hebt</h2>
              <p className="mt-4 max-w-md text-[16px] leading-relaxed text-muted">
                Een korte omschrijving is genoeg. Ik lees elke aanvraag zelf en antwoord per e-mail, meestal binnen een of
                twee werkdagen. Vrijblijvend.
              </p>
            </div>
            <div className="rounded-2xl border border-line bg-panel p-5 shadow-[inset_0_3px_0_var(--color-accent)] sm:p-7">
              <RequestForm />
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line px-5 py-8 text-center font-display text-[10px] font-semibold uppercase tracking-[0.24em] text-faint">
        Dalfon Digital Technologies · Building the future, digitally.
      </footer>
    </div>
  );
}
