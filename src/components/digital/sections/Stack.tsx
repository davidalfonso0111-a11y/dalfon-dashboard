import { STACK } from "@/lib/digital/content";
import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import type { Lang } from "@/lib/digital/i18n/routes";
import { SectionHeading } from "./SectionHeading";

/** Tech stack: tekstlabels in een baan rond de kern. Op gsm een gewone lijst. */
export function Stack({ lang }: { lang: Lang }) {
  const t = PAGE_TEXT[lang];
  return (
    <section id="stack" data-pose="stack" className="relative py-24 sm:py-32">
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[1fr_1.1fr]">
        <SectionHeading title={t.stack[0]} text={t.stack[1]} />
        <div className="relative">
          <ul aria-label={t.stackLabel} className="flex flex-wrap gap-2 lg:hidden">
            {STACK.map((s) => (
              <li key={s} className="dd-glass rounded-md px-3 py-1.5 font-mono text-[12.5px] text-dd-text">
                {s}
              </li>
            ))}
          </ul>
          <div aria-hidden="true" className="relative mx-auto hidden aspect-square w-full max-w-[520px] lg:block">
            <div className="absolute inset-[18%] rounded-full border border-[rgb(0_229_255/0.2)]" />
            <div className="absolute inset-0 rounded-full border border-dashed border-[rgb(0_229_255/0.14)]" />
            <div data-css-core className="absolute left-1/2 top-1/2 h-16 w-16 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,#bff8ff_0%,#00E5FF_35%,rgba(0,229,255,0)_70%)] shadow-[0_0_60px_10px_rgb(0_229_255/0.35)]" />
            <div className="dd-orbit absolute inset-0">
              {STACK.map((s, i) => {
                const a = (i / STACK.length) * Math.PI * 2;
                const r = i % 2 ? 50 : 34;
                return (
                  <span
                    key={s}
                    className="dd-orbit-label dd-glass absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-md px-2.5 py-1 font-mono text-[12px]"
                    style={{ left: `${50 + Math.cos(a) * r}%`, top: `${50 + Math.sin(a) * r}%` }}
                  >
                    {s}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
