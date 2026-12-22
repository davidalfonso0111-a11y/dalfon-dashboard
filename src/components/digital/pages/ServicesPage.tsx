import Link from "next/link";
import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import { href, SERVICE_IDS, type Lang } from "@/lib/digital/i18n/routes";
import { UI } from "@/lib/digital/i18n/ui";
import { CallToAction } from "../sections/CallToAction";
import { DEVICE_FOR, Device } from "../sections/Devices";
import { PageHeader } from "../sections/PageHeader";

/** Overzicht van de vier diensten, elk met een link naar de eigen pagina. */
export function ServicesPage({ lang }: { lang: Lang }) {
  const t = PAGE_TEXT[lang];
  const names = UI[lang].services;
  return (
    <main id="content" className="dd-page relative">
      <PageHeader pose="diensten" title={t.overview.title} text={t.overview.text} />
      <section data-pose="lezen" className="relative pb-10 pt-12">
        <ul className="mx-auto max-w-7xl space-y-8 px-5 sm:px-8">
          {SERVICE_IDS.map((id, i) => {
            const s = t.services[id];
            return (
              <li key={id} data-reveal className="dd-glass dd-corners grid items-center gap-8 rounded-2xl p-6 sm:p-9 lg:grid-cols-2 lg:gap-14">
                <div className={i % 2 ? "lg:order-2" : ""}>
                  <h2 className="text-[clamp(23px,2.7vw,32px)] font-bold leading-tight">{names[id]}</h2>
                  <p className="mt-4 text-[17px] leading-relaxed text-dd-soft">{s.lead}</p>
                  <h3 className="mt-6 !font-rajdhani text-[18px] font-bold">{t.overview.signs}</h3>
                  <ul className="mt-2 space-y-2 text-[16px] leading-relaxed text-dd-soft">
                    {s.signs.slice(0, 3).map((x) => (
                      <li key={x} className="flex gap-3">
                        <span aria-hidden="true" className="mt-[12px] h-px w-3.5 shrink-0 bg-dd-cyan" />
                        {x}
                      </li>
                    ))}
                  </ul>
                  <Link prefetch href={href(lang, id)} className="dd-btn dd-btn-ghost mt-7">
                    {t.cards.more}
                    <span className="sr-only">: {names[id]}</span>
                  </Link>
                </div>
                <Device kind={DEVICE_FOR[id]} screens={t.screens} large />
              </li>
            );
          })}
        </ul>
      </section>
      <CallToAction lang={lang} title={t.overview.cta[0]} text={t.overview.cta[1]} />
    </main>
  );
}
