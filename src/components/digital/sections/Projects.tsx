import { PROJECTS } from "@/lib/digital/content";
import { Device } from "./Devices";
import { SectionHeading } from "./SectionHeading";

/** Voorbeelden: toestellen met bewegende concepten. Vervang de teksten in lib/digital/content.ts. */
export function Projects() {
  return (
    <section data-pose="lezen" className="relative py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading title="Zo kan het eruitzien" text="Drie concepten van wat we voor je kunnen bouwen. Hier komen echte cases zodra we die mogen tonen." />
        <ul className="mt-12 grid gap-6 md:grid-cols-3">
          {PROJECTS.map((p, i) => (
            <li key={p.title} data-reveal style={{ "--dd-wait": `${i * 0.08}s` } as React.CSSProperties}>
              <div data-tilt className="dd-glass dd-card dd-corners h-full rounded-2xl p-5">
                <span aria-hidden="true" className="dd-card-fx" />
                <Device kind={p.device} />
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
