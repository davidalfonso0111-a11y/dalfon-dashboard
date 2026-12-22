import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import type { Lang } from "@/lib/digital/i18n/routes";
import { SectionHeading } from "./SectionHeading";

/** Werkwijze: een lichtpad langs vijf stappen. Het pad trekt zich door zodra je het ziet. */
export function Process({ lang }: { lang: Lang }) {
  const t = PAGE_TEXT[lang].process;
  return (
    <section id="werkwijze" data-pose="werkwijze" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading title={t.title} text={t.text} />
        <ol data-reveal className="relative mt-14 grid gap-10 lg:grid-cols-5 lg:gap-4">
          <span aria-hidden="true" className="absolute left-[15px] top-0 h-full w-px bg-[rgb(0_229_255/0.18)] lg:left-0 lg:top-[15px] lg:h-px lg:w-full" />
          <span
            aria-hidden="true"
            className="dd-process-light absolute left-[15px] top-0 h-full w-px bg-dd-cyan shadow-[0_0_12px_#00E5FF] lg:left-0 lg:top-[15px] lg:h-px lg:w-full"
          />
          {t.steps.map(([title, text], i) => (
            <li key={title} className="relative pl-12 lg:pl-0 lg:pt-14">
              <span
                aria-hidden="true"
                className="absolute left-0 top-0 flex h-[31px] w-[31px] items-center justify-center rounded-full border border-dd-cyan bg-dd-bg font-mono text-[12px] text-dd-cyan shadow-[0_0_14px_-2px_#00E5FF]"
              >
                {i + 1}
              </span>
              <div className="dd-glass h-full rounded-xl p-5">
                <h3 className="break-words text-[17px] font-bold leading-snug lg:text-[14.5px] xl:text-[17px]">{title}</h3>
                <p className="mt-2 max-w-[44ch] text-[15px] leading-relaxed text-dd-soft">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
