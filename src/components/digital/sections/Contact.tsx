import { COMPANY, whatsappLink } from "@/lib/digital/content";
import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import type { Lang } from "@/lib/digital/i18n/routes";
import { UI } from "@/lib/digital/i18n/ui";
import { GlassPanel } from "../ui/GlassPanel";
import { ContactForm } from "./ContactForm";
import { WhatsAppIcon } from "./WhatsAppButton";

const row = "dd-glass flex min-h-[72px] items-center gap-4 rounded-xl px-4 py-3 transition-colors hover:border-dd-cyan";
const icon = "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[rgb(0_229_255/0.3)] text-dd-cyan";

function Lines({ title, value }: { title: string; value: string }) {
  return (
    <span className="min-w-0">
      <span className="block font-rajdhani text-[17px] font-bold leading-tight">{title}</span>
      <span className="block break-words text-[15px] text-dd-cyan">{value}</span>
    </span>
  );
}

/** Contactpagina: WhatsApp, telefoon en e-mail naast het formulier. */
export function Contact({ lang }: { lang: Lang }) {
  const t = PAGE_TEXT[lang].contact;
  const ui = UI[lang];
  return (
    <section data-pose="contact" className="relative pb-28 pt-32 sm:pt-40">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 sm:px-8 lg:grid-cols-[1fr_1.25fr]">
        <div>
          <h1 className="text-balance text-[clamp(32px,3.5vw,48px)] font-bold leading-[1.06]">{t.title}</h1>
          <p className="mt-5 max-w-[48ch] text-[17px] leading-relaxed text-dd-soft">
            {t.text}
          </p>
          <ul className="mt-9 space-y-3">
            <li>
              <a href={whatsappLink(ui.whatsappText)} target="_blank" rel="noopener noreferrer" className={row}>
                <span className={icon}>
                  <WhatsAppIcon size={21} />
                </span>
                <Lines title={t.whatsapp} value={COMPANY.phone} />
              </a>
            </li>
            <li>
              <a href={COMPANY.phoneHref} className={row}>
                <span className={icon}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                    <path d="M6 3h3.5l1.7 4.6-2.3 1.7a12 12 0 0 0 5.8 5.8l1.7-2.3L21 14.5V18a3 3 0 0 1-3 3A15 15 0 0 1 3 6a3 3 0 0 1 3-3Z" />
                  </svg>
                </span>
                <Lines title={t.call} value={COMPANY.phone} />
              </a>
            </li>
            <li>
              <a href={`mailto:${COMPANY.email}`} className={row}>
                <span className={icon}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="m3.5 7 8.5 6 8.5-6" />
                  </svg>
                </span>
                <Lines title={t.mail} value={COMPANY.email} />
              </a>
            </li>
          </ul>
          <p className="mt-6 text-[15px] text-dd-soft">{t.from}</p>
        </div>
        <GlassPanel title={ui.form.title} className="relative self-start">
          <ContactForm />
        </GlassPanel>
      </div>
    </section>
  );
}
