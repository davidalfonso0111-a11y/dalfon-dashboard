import { COMPANY, CONTACT } from "@/lib/digital/content";
import { MagneticButton } from "../ui/MagneticButton";
import { WhatsAppButton } from "./WhatsAppButton";

/** Afsluiter van elke pagina: formulier, WhatsApp of bellen. */
export function CallToAction({
  title = "Heb je een idee? Vertel het ons",
  text = "Je hoeft het nog niet helemaal uitgewerkt te hebben. We denken graag met je mee, en de kennismaking is vrijblijvend.",
  href = CONTACT,
  message,
}: {
  title?: string;
  text?: string;
  href?: string;
  message?: string;
}) {
  return (
    <section data-pose="start" className="relative py-28 sm:py-40">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div data-reveal className="max-w-[36rem]">
          <h2 className="text-balance text-[clamp(28px,4vw,48px)] font-bold leading-[1.1] [text-shadow:0_2px_28px_rgb(4_7_13/0.95)]">{title}</h2>
          <p className="mt-5 max-w-[50ch] text-[17px] leading-relaxed text-dd-soft [text-shadow:0_1px_14px_rgb(4_7_13/1)]">{text}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <MagneticButton href={href}>Start een project</MagneticButton>
            <WhatsAppButton text={message} />
          </div>
          <p className="mt-5 text-[15px] text-dd-soft">
            Liever bellen? Dat kan op{" "}
            <a href={COMPANY.phoneHref} className="whitespace-nowrap text-dd-cyan underline-offset-4 hover:underline">
              {COMPANY.phone}
            </a>
            .
          </p>
        </div>
      </div>
    </section>
  );
}
