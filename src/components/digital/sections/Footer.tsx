"use client";

import Link from "next/link";
import { COMPANY, whatsappLink } from "@/lib/digital/content";
import { href, NAV, SERVICE_IDS } from "@/lib/digital/i18n/routes";
import { useSite } from "@/lib/digital/i18n/useSite";
import { Wordmark } from "../Wordmark";

const link = "inline-block py-1.5 text-[15px] text-dd-soft transition-colors hover:text-dd-cyan";

export function Footer() {
  const { lang, ui } = useSite();
  return (
    <footer className="relative border-t border-[rgb(0_229_255/0.15)] bg-[rgb(4_7_13/0.82)] pb-28 pt-12 sm:pb-12">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-5 sm:px-8 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div className="col-span-2 lg:col-span-1">
          <Wordmark />
          <p className="mt-5 max-w-[34ch] text-[15px] leading-relaxed text-dd-soft">{ui.footer}</p>
        </div>
        <nav aria-label={ui.pages}>
          <h2 className="!font-rajdhani text-[16px] font-bold">{ui.pages}</h2>
          <ul className="mt-2">
            {NAV.map((n) => (
              <li key={n}>
                <Link href={href(lang, n)} className={link}>
                  {ui.nav[n]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={ui.nav.services}>
          <h2 className="!font-rajdhani text-[16px] font-bold">{ui.nav.services}</h2>
          <ul className="mt-2">
            {SERVICE_IDS.map((s) => (
              <li key={s}>
                <Link href={href(lang, s)} className={link}>
                  {ui.services[s]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="col-span-2 lg:col-span-1">
          <h2 className="!font-rajdhani text-[16px] font-bold">{ui.nav.contact}</h2>
          <ul className="mt-2">
            <li>
              <a href={whatsappLink(ui.whatsappText)} target="_blank" rel="noopener noreferrer" className={link}>
                WhatsApp
              </a>
            </li>
            <li>
              <a href={COMPANY.phoneHref} className={link}>
                {COMPANY.phone}
              </a>
            </li>
            <li>
              <a href={`mailto:${COMPANY.email}`} className={link}>
                {COMPANY.email}
              </a>
            </li>
          </ul>
        </div>
        <p className="col-span-2 flex flex-wrap items-center gap-x-6 text-[13px] text-dd-muted lg:col-span-4">
          <span>© {new Date().getFullYear()} DALFON Digital Technologies</span>
          <Link href={href(lang, "privacy")} className="inline-block py-1.5 text-dd-soft underline underline-offset-4 transition-colors hover:text-dd-cyan">
            {ui.privacy}
          </Link>
        </p>
      </div>
    </footer>
  );
}
