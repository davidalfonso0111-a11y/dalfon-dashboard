import Link from "next/link";
import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import { contactHref, href, SERVICE_IDS, type Lang } from "@/lib/digital/i18n/routes";
import type { ServiceId } from "@/lib/digital/i18n/types";
import { UI } from "@/lib/digital/i18n/ui";
import { CallToAction } from "../sections/CallToAction";
import { DEVICE_FOR, Device } from "../sections/Devices";
import { PageHeader } from "../sections/PageHeader";
import { SectionHeading } from "../sections/SectionHeading";
import { WhatsAppButton } from "../sections/WhatsAppButton";
import { MagneticButton } from "../ui/MagneticButton";

const wrap = "mx-auto max-w-7xl px-5 sm:px-8";

/** Eén dienst, breed uitgelegd: wat het is, voor wie, wat je krijgt, een voorbeeld en vragen. */
export function ServicePage({ lang, id }: { lang: Lang; id: ServiceId }) {
  const ui = UI[lang];
  const { detail: t, services, screens } = PAGE_TEXT[lang];
  const d = services[id];
  const contact = contactHref(lang, id);

  return (
    <main id="content" className="dd-page relative">
      <PageHeader
        pose={id}
        title={d.headline}
        text={d.lead}
        above={
          <Link href={href(lang, "services")} className="mb-5 inline-flex min-h-11 items-center gap-2 text-[15px] text-dd-cyan underline-offset-4 hover:underline">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 5-7 7 7 7" />
            </svg>
            {t.all}
          </Link>
        }
      >
        <MagneticButton href={contact}>{ui.start}</MagneticButton>
        <WhatsAppButton text={d.message} label={t.ask} />
      </PageHeader>

      <section data-pose="lezen" className="relative py-20 sm:py-28">
        <div className={`${wrap} grid items-center gap-12 lg:grid-cols-2 lg:gap-16`}>
          <div>
            <SectionHeading title={t.what} />
            <div data-reveal className="mt-6 max-w-[58ch] space-y-4 text-[17px] leading-relaxed text-dd-soft">
              {d.what.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </div>
          <div data-reveal>
            <Device kind={DEVICE_FOR[id]} screens={screens} large />
          </div>
        </div>
      </section>

      <section className="relative py-20 sm:py-28">
        <div className={`${wrap} grid gap-10 lg:grid-cols-2 lg:gap-16`}>
          <SectionHeading title={t.signs} text={t.signsText} />
          <ul data-reveal className="divide-y divide-[rgb(0_229_255/0.18)] border-y border-[rgb(0_229_255/0.18)]">
            {d.signs.map((s) => (
              <li key={s} className="flex gap-4 py-5 text-[17px] leading-relaxed">
                <svg className="mt-1 shrink-0 text-dd-cyan" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
                {s}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="relative py-20 sm:py-28">
        <div className={wrap}>
          <SectionHeading title={t.gets} />
          <ul data-reveal className="dd-glass dd-corners mt-10 grid gap-x-12 gap-y-9 rounded-2xl p-7 sm:grid-cols-2 sm:p-10 lg:grid-cols-3">
            {d.gets.map(([title, text]) => (
              <li key={title}>
                <h3 className="text-[17px] font-bold leading-snug">{title}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-dd-soft">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section data-pose="werkwijze" className="relative py-20 sm:py-28">
        <div className={wrap}>
          <SectionHeading title={d.example.title} text={t.exampleText} />
          <ol data-reveal className="mt-10 grid gap-5 lg:grid-cols-3">
            {d.example.steps.map((s, i) => (
              <li key={s} className="dd-glass flex gap-4 rounded-xl p-6 text-[16.5px] leading-relaxed">
                <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-dd-gold font-mono text-[13px] text-dd-gold">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section data-pose="lezen" className="relative py-20 sm:py-28">
        <div className={`${wrap} grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-16`}>
          <SectionHeading title={t.faq} />
          <div data-reveal className="space-y-3">
            {d.faq.map(([q, a]) => (
              <details key={q} className="dd-faq dd-glass rounded-xl">
                <summary className="flex min-h-[60px] items-center justify-between gap-4 rounded-xl px-5 py-4 text-[17px] font-semibold">
                  {q}
                  <svg className="dd-faq-mark shrink-0 text-dd-cyan" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </summary>
                <p className="max-w-[64ch] px-5 pb-5 text-[16px] leading-relaxed text-dd-soft">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <nav aria-label={t.others} className="relative">
        <div className={wrap}>
          <h2 className="text-[20px] font-bold">{t.others}</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {SERVICE_IDS.filter((s) => s !== id).map((s) => (
              <li key={s}>
                <Link prefetch href={href(lang, s)} className="dd-btn dd-btn-ghost">
                  {ui.services[s]}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <CallToAction lang={lang} href={contact} message={d.message} />
    </main>
  );
}
