import { COMPANY } from "@/lib/digital/content";
import { GlassPanel } from "../ui/GlassPanel";
import { ContactForm } from "./ContactForm";
import { SectionHeading } from "./SectionHeading";

/** Contact: de kern dimt, het formulier staat in een glaspaneel. */
export function Contact() {
  return (
    <section id="contact" data-section="contact" className="relative py-28 sm:py-36">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_1.25fr]">
        <div>
          <SectionHeading index="05" label="Contact" title="Start een project" text="Vertel kort wat je nodig hebt. Je krijgt antwoord per e-mail, vrijblijvend." />
          <dl className="mt-10 space-y-4">
            <div>
              <dt className="dd-label">E-mail</dt>
              <dd className="mt-1">
                <a href={`mailto:${COMPANY.email}`} className="text-[17px] text-dd-cyan underline-offset-4 hover:underline">
                  {COMPANY.email}
                </a>
              </dd>
            </div>
            <div>
              <dt className="dd-label">Locatie</dt>
              <dd className="mt-1 text-[17px]">
                {COMPANY.city}, {COMPANY.country}
              </dd>
            </div>
          </dl>
        </div>
        <GlassPanel title="Nieuwe aanvraag" readout="FORM.05" className="relative">
          <ContactForm />
        </GlassPanel>
      </div>
    </section>
  );
}
