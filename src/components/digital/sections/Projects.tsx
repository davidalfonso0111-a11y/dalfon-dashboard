import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import type { Lang } from "@/lib/digital/i18n/routes";
import { Device } from "./Devices";
import { SectionHeading } from "./SectionHeading";

const DEVICES = ["laptop", "phone", "tablet"] as const;

/** Concepten met een bewegend voorbeeldscherm. Vervang ze door echte projecten zodra die getoond mogen worden (i18n: concepts). */
export function Projects({ lang }: { lang: Lang }) {
  const { concepts: t, screens } = PAGE_TEXT[lang];
  return (
    <section data-pose="lezen" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading title={t.title} text={t.text} />
        <ul className="mt-12 grid gap-6 md:grid-cols-3">
          {t.items.map((p, i) => (
            <li key={p.title} data-reveal style={{ "--dd-wait": `${i * 0.08}s` } as React.CSSProperties}>
              <div data-tilt className="dd-glass dd-card dd-corners h-full rounded-2xl p-5">
                <span aria-hidden="true" className="dd-card-fx" />
                <Device kind={DEVICES[i]} screens={screens} />
                <p className="dd-label mt-5">{p.kind}</p>
                <h3 className="mt-1 text-[17px] font-bold">{p.title}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-dd-soft">{p.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
