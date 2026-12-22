import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import { href, type Lang } from "@/lib/digital/i18n/routes";
import { CallToAction } from "../sections/CallToAction";
import { PageHeader } from "../sections/PageHeader";
import { Process } from "../sections/Process";
import { SectionHeading } from "../sections/SectionHeading";
import { Stack } from "../sections/Stack";
import { MagneticButton } from "../ui/MagneticButton";

/** Wie we zijn, hoe we werken en waarmee we bouwen. */
export function AboutPage({ lang }: { lang: Lang }) {
  const t = PAGE_TEXT[lang].about;
  return (
    <main id="content" className="dd-page relative">
      <PageHeader pose="over" title={t.title} text={t.text}>
        <MagneticButton href={href(lang, "contact")}>{t.button}</MagneticButton>
      </PageHeader>
      <section data-pose="lezen" className="relative py-24 sm:py-32">
        <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <SectionHeading title={t.heading} />
            <div data-reveal className="mt-6 max-w-[58ch] space-y-4 text-[17px] leading-relaxed text-dd-soft">
              {t.story.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </div>
          <ul className="divide-y divide-[rgb(0_229_255/0.18)] self-start border-y border-[rgb(0_229_255/0.18)]">
            {t.values.map(([title, text]) => (
              <li key={title} data-reveal className="grid gap-1.5 py-6 sm:grid-cols-[13rem_1fr] sm:gap-6">
                <h3 className="text-[18px] font-bold leading-snug">{title}</h3>
                <p className="text-[16px] leading-relaxed text-dd-soft">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Process lang={lang} />
      <Stack lang={lang} />
      <CallToAction lang={lang} title={t.cta[0]} text={t.cta[1]} />
    </main>
  );
}
