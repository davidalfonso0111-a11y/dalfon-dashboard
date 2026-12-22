import { COMPANY, CONTACT, VALUES } from "@/lib/digital/content";
import { pageMetadata } from "@/lib/digital/metadata";
import { CallToAction } from "@/components/digital/sections/CallToAction";
import { PageHeader } from "@/components/digital/sections/PageHeader";
import { Process } from "@/components/digital/sections/Process";
import { SectionHeading } from "@/components/digital/sections/SectionHeading";
import { Stack } from "@/components/digital/sections/Stack";
import { MagneticButton } from "@/components/digital/ui/MagneticButton";

export const metadata = pageMetadata(
  "Over ons · DALFON Digital Technologies",
  "DALFON is een softwarebedrijf uit Antwerpen. Lees wie we zijn, hoe we werken en hoe een project verloopt, van kennismaking tot lancering.",
);

export default function AboutPage() {
  return (
    <main id="inhoud" className="dd-page relative">
      <PageHeader
        pose="over"
        title="Wie zijn wij?"
        text={`DALFON Digital Technologies is een softwarebedrijf uit ${COMPANY.city}. We bouwen websites, apps, AI-chatbots en automatisering voor bedrijven die vooruit willen.`}
      >
        <MagneticButton href={CONTACT}>Maak kennis</MagneticButton>
      </PageHeader>
      <section data-pose="lezen" className="relative py-24 sm:py-32">
        <div className="mx-auto grid max-w-7xl gap-14 px-5 sm:px-8 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <SectionHeading title="Technologie moet je werk makkelijker maken" />
            <div data-reveal className="mt-6 max-w-[58ch] space-y-4 text-[17px] leading-relaxed text-dd-soft">
              <p>
                Veel ondernemers weten dat het digitaal beter kan, maar niet waar ze moeten beginnen. Er zijn duizend programma&apos;s, iedereen gebruikt moeilijke woorden, en intussen ligt het gewone werk te wachten.
              </p>
              <p>
                Daar helpen wij. We luisteren eerst naar hoe je werkt en wat je tegenhoudt. Daarna bouwen we wat daarbij past: soms een website, soms een app, soms een kleine automatisering die je elke dag werk bespaart.
              </p>
              <p>Ook na de lancering blijven we bereikbaar. Je software groeit mee met je bedrijf.</p>
            </div>
          </div>
          <ul className="divide-y divide-[rgb(0_229_255/0.18)] self-start border-y border-[rgb(0_229_255/0.18)]">
            {VALUES.map((v) => (
              <li key={v.title} data-reveal className="grid gap-1.5 py-6 sm:grid-cols-[13rem_1fr] sm:gap-6">
                <h3 className="text-[18px] font-bold leading-snug">{v.title}</h3>
                <p className="text-[16px] leading-relaxed text-dd-soft">{v.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <Process />
      <Stack />
      <CallToAction title="Benieuwd of het klikt?" text="Vertel ons waar je mee bezig bent. In een eerste gesprek hoor je snel of wij je kunnen helpen, en hoe." />
    </main>
  );
}
