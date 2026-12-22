import { PROCESS } from "@/lib/digital/content";
import { SectionHeading } from "./SectionHeading";

/** Werkwijze: een lichtpad langs vijf nodes. Het pad licht op terwijl je scrolt. */
export function Process() {
  return (
    <section id="werkwijze" data-section="werkwijze" className="relative py-28 sm:py-36">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading index="02" label="Werkwijze" title="Van idee tot lancering" text="Vijf stappen, zodat je altijd weet waar je project staat." />
        <ol data-process className="relative mt-16 grid gap-10 lg:grid-cols-5 lg:gap-4">
          <span aria-hidden="true" className="absolute left-[15px] top-0 h-full w-px bg-[rgb(0_229_255/0.18)] lg:left-0 lg:top-[15px] lg:h-px lg:w-full" />
          <span
            data-process-light
            aria-hidden="true"
            className="absolute left-[15px] top-0 h-full w-px origin-top bg-dd-cyan shadow-[0_0_12px_#00E5FF] lg:left-0 lg:top-[15px] lg:h-px lg:w-full lg:origin-left"
          />
          {PROCESS.map((p, i) => (
            <li key={p.title} data-process-node className="relative pl-12 lg:pl-0 lg:pt-14">
              <span
                aria-hidden="true"
                className="absolute left-0 top-0 flex h-[31px] w-[31px] items-center justify-center rounded-full border border-dd-cyan bg-dd-bg font-mono text-[12px] text-dd-cyan shadow-[0_0_14px_-2px_#00E5FF]"
              >
                {i + 1}
              </span>
              <div data-tilt className="dd-glass dd-card h-full rounded-xl p-5">
                <span aria-hidden="true" className="dd-card-fx" style={{ "--dd-delay": `${i * 1.4}s` } as React.CSSProperties} />
                <h3 className="text-[17px] font-bold leading-snug">{p.title}</h3>
                <p className="mt-2 max-w-[44ch] text-[15px] leading-relaxed text-dd-soft">{p.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
