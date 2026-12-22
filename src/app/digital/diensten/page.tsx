import Link from "next/link";
import { SERVICES } from "@/lib/digital/content";
import { pageMetadata } from "@/lib/digital/metadata";
import { detailById, serviceHref } from "@/lib/digital/services";
import { CallToAction } from "@/components/digital/sections/CallToAction";
import { DEVICE_FOR, Device } from "@/components/digital/sections/Devices";
import { PageHeader } from "@/components/digital/sections/PageHeader";

export const metadata = pageMetadata(
  "Diensten · DALFON Digital Technologies",
  "Websites en webshops, apps, AI-chatbots en automatisering. In gewone taal uitgelegd: wat het is, voor wie het is en wat je krijgt.",
);

export default function ServicesPage() {
  return (
    <main id="inhoud" className="dd-page relative">
      <PageHeader pose="diensten" title="Wat we voor je kunnen doen" text="Vier diensten, uitgelegd zonder vakwoorden. Weet je nog niet precies wat je nodig hebt? Kijk dan welke situatie je herkent." />
      <section data-pose="lezen" className="relative pb-10 pt-12">
        <ul className="mx-auto max-w-7xl space-y-8 px-5 sm:px-8">
          {SERVICES.map((s, i) => {
            const d = detailById(s.id);
            return (
              <li key={s.id} data-reveal className="dd-glass dd-corners grid items-center gap-8 rounded-2xl p-6 sm:p-9 lg:grid-cols-2 lg:gap-14">
                <div className={i % 2 ? "lg:order-2" : ""}>
                  <h2 className="text-[clamp(23px,2.7vw,32px)] font-bold leading-tight">{s.title}</h2>
                  <p className="mt-4 text-[17px] leading-relaxed text-dd-soft">{d.lead}</p>
                  <h3 className="mt-6 !font-rajdhani text-[18px] font-bold">Iets voor jou als je dit herkent</h3>
                  <ul className="mt-2 space-y-2 text-[16px] leading-relaxed text-dd-soft">
                    {d.signs.slice(0, 3).map((x) => (
                      <li key={x} className="flex gap-3">
                        <span aria-hidden="true" className="mt-[12px] h-px w-3.5 shrink-0 bg-dd-cyan" />
                        {x}
                      </li>
                    ))}
                  </ul>
                  <Link prefetch href={serviceHref(s.id)} className="dd-btn dd-btn-ghost mt-7">
                    Lees hoe het werkt<span className="sr-only">: {s.title}</span>
                  </Link>
                </div>
                <Device kind={DEVICE_FOR[s.id]} large />
              </li>
            );
          })}
        </ul>
      </section>
      <CallToAction title="Weet je niet wat je nodig hebt?" text="Dat hoeft ook niet. Vertel wat je nu veel tijd of klanten kost, dan zoeken wij mee naar de beste oplossing." />
    </main>
  );
}
