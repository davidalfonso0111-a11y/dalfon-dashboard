import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CONTACT, SERVICES } from "@/lib/digital/content";
import { pageMetadata } from "@/lib/digital/metadata";
import { detailBySlug, SERVICE_DETAILS, serviceHref } from "@/lib/digital/services";
import { CallToAction } from "@/components/digital/sections/CallToAction";
import { DEVICE_FOR, Device } from "@/components/digital/sections/Devices";
import { PageHeader } from "@/components/digital/sections/PageHeader";
import { SectionHeading } from "@/components/digital/sections/SectionHeading";
import { WhatsAppButton } from "@/components/digital/sections/WhatsAppButton";
import { MagneticButton } from "@/components/digital/ui/MagneticButton";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export const generateStaticParams = () => SERVICE_DETAILS.map(({ slug }) => ({ slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = detailBySlug((await params).slug);
  const s = d && SERVICES.find((x) => x.id === d.id);
  return d && s ? pageMetadata(`${s.title} · DALFON Digital Technologies`, d.metaDescription) : {};
}

const wrap = "mx-auto max-w-7xl px-5 sm:px-8";

/** Eén dienst, breed uitgelegd: wat het is, voor wie, wat je krijgt, een voorbeeld en vragen. */
export default async function ServicePage({ params }: Props) {
  const d = detailBySlug((await params).slug);
  const service = d && SERVICES.find((s) => s.id === d.id);
  if (!d || !service) notFound();
  const contact = `${CONTACT}?dienst=${d.id}`;
  const message = `Hallo DALFON, ik heb een vraag over ${service.title.replace(/^[WA](?=[a-z])/, (c) => c.toLowerCase())}.`;

  return (
    <main id="inhoud" className="dd-page relative">
      <PageHeader
        pose={d.id}
        title={d.headline}
        text={d.lead}
        above={
          <Link href="/digital/diensten" className="mb-5 inline-flex min-h-11 items-center gap-2 text-[15px] text-dd-cyan underline-offset-4 hover:underline">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m15 5-7 7 7 7" />
            </svg>
            Alle diensten
          </Link>
        }
      >
        <MagneticButton href={contact}>Start een project</MagneticButton>
        <WhatsAppButton text={message} label="Vraag het via WhatsApp" />
      </PageHeader>

      <section data-pose="lezen" className="relative py-20 sm:py-28">
        <div className={`${wrap} grid items-center gap-12 lg:grid-cols-2 lg:gap-16`}>
          <div>
            <SectionHeading title={d.what.title} />
            <div data-reveal className="mt-6 max-w-[58ch] space-y-4 text-[17px] leading-relaxed text-dd-soft">
              {d.what.text.map((t) => (
                <p key={t}>{t}</p>
              ))}
            </div>
          </div>
          <div data-reveal>
            <Device kind={DEVICE_FOR[d.id]} large />
          </div>
        </div>
      </section>

      <section className="relative py-20 sm:py-28">
        <div className={`${wrap} grid gap-10 lg:grid-cols-2 lg:gap-16`}>
          <SectionHeading title="Herken je dit?" text="Dan is dit waarschijnlijk iets voor jou." />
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
          <SectionHeading title="Wat je krijgt" />
          <ul data-reveal className="dd-glass dd-corners mt-10 grid gap-x-12 gap-y-9 rounded-2xl p-7 sm:grid-cols-2 sm:p-10 lg:grid-cols-3">
            {d.gets.map((g) => (
              <li key={g.title}>
                <h3 className="text-[17px] font-bold leading-snug">{g.title}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-dd-soft">{g.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section data-pose="werkwijze" className="relative py-20 sm:py-28">
        <div className={wrap}>
          <SectionHeading title={d.example.title} text="Een voorbeeld van hoe het in de praktijk kan gaan." />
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
          <SectionHeading title="Veelgestelde vragen" />
          <div data-reveal className="space-y-3">
            {d.faq.map((f) => (
              <details key={f.q} className="dd-faq dd-glass rounded-xl">
                <summary className="flex min-h-[60px] items-center justify-between gap-4 rounded-xl px-5 py-4 text-[17px] font-semibold">
                  {f.q}
                  <svg className="dd-faq-mark shrink-0 text-dd-cyan" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                </summary>
                <p className="max-w-[64ch] px-5 pb-5 text-[16px] leading-relaxed text-dd-soft">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <nav aria-label="Andere diensten" className="relative">
        <div className={wrap}>
          <h2 className="text-[20px] font-bold">Bekijk ook</h2>
          <ul className="mt-4 flex flex-wrap gap-3">
            {SERVICES.filter((s) => s.id !== d.id).map((s) => (
              <li key={s.id}>
                <Link prefetch href={serviceHref(s.id)} className="dd-btn dd-btn-ghost">
                  {s.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <CallToAction href={contact} message={message} />
    </main>
  );
}
