import { SERVICES } from "@/lib/digital/content";
import { SectionHeading } from "./SectionHeading";
import { ServiceIcon } from "./ServiceIcon";

/** Diensten: vier holografische kaarten. Op grote schermen draaien ze in een 3D-cirkel mee met het scrollen. */
export function Services() {
  return (
    <section id="diensten" data-section="diensten" className="relative py-28 sm:py-36">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          index="01"
          label="Diensten"
          title="Wat we voor je bouwen"
          text="Vier disciplines, één team. Je werkt rechtstreeks met de mensen die het bouwen."
        />
        <div data-services-stage className="mt-14 [perspective:1400px]">
          <ul data-services-ring className="grid gap-5 [transform-style:preserve-3d] sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((s) => (
              <li key={s.id} data-service={s.id} className="[transform-style:preserve-3d]">
                <div data-tilt className="dd-svc dd-card dd-glass dd-corners group h-full rounded-2xl p-6 transition-shadow duration-300">
                  <span aria-hidden="true" className="dd-card-fx" />
                  <div className="flex items-start justify-between">
                    <span className="text-dd-cyan">
                      <ServiceIcon id={s.id} />
                    </span>
                    <span className="font-mono text-[11px] text-dd-muted">{s.short}</span>
                  </div>
                  <h3 className="mt-6 text-[19px] font-bold leading-snug">{s.title}</h3>
                  <p className="mt-3 text-[15px] leading-relaxed text-dd-soft">{s.text}</p>
                  <ul className="mt-5 space-y-1.5 border-t border-[rgb(0_229_255/0.15)] pt-4 text-[14px]">
                    {s.points.map((p) => (
                      <li key={p} className="flex gap-2.5">
                        <span aria-hidden="true" className="mt-[9px] h-px w-3 shrink-0 bg-dd-cyan" />
                        {p}
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
