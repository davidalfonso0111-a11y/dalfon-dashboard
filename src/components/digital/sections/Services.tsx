import Link from "next/link";
import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import { href, SERVICE_IDS, type Lang } from "@/lib/digital/i18n/routes";
import { UI } from "@/lib/digital/i18n/ui";
import { SectionHeading } from "./SectionHeading";
import { ServiceIcon } from "./ServiceIcon";

/** De vier diensten als kaarten; elke kaart gaat naar de eigen pagina met uitleg. */
export function Services({ lang }: { lang: Lang }) {
  const { cards, services } = PAGE_TEXT[lang];
  return (
    <section data-pose="kaarten" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading title={cards.title} text={cards.text} />
        <ul className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICE_IDS.map((id, i) => (
            <li key={id} data-reveal style={{ "--dd-wait": `${i * 0.07}s` } as React.CSSProperties}>
              <Link prefetch href={href(lang, id)} data-tilt className="dd-svc dd-card dd-glass dd-corners flex h-full flex-col rounded-2xl p-6">
                <span aria-hidden="true" className="dd-card-fx" />
                <span className="text-dd-cyan">
                  <ServiceIcon id={id} />
                </span>
                <h3 className="mt-6 break-words text-[19px] font-bold lg:text-[17px] xl:text-[19px] leading-snug">{UI[lang].services[id]}</h3>
                <p className="mt-3 text-[15px] leading-relaxed text-dd-soft">{services[id].text}</p>
                <ul className="mt-5 space-y-1.5 border-t border-[rgb(0_229_255/0.15)] pt-4 text-[14px]">
                  {services[id].points.map((p) => (
                    <li key={p} className="flex gap-2.5">
                      <span aria-hidden="true" className="mt-[9px] h-px w-3 shrink-0 bg-dd-cyan" />
                      {p}
                    </li>
                  ))}
                </ul>
                <span className="mt-auto pt-6 font-rajdhani text-[16px] font-bold tracking-[0.04em] text-dd-cyan">{cards.more}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
