import Link from "next/link";
import { COMPANY, NAV, SERVICES, whatsappLink } from "@/lib/digital/content";
import { serviceHref } from "@/lib/digital/services";
import { Wordmark } from "../Wordmark";

const link = "inline-block py-1.5 text-[15px] text-dd-soft transition-colors hover:text-dd-cyan";

export function Footer() {
  return (
    <footer className="relative border-t border-[rgb(0_229_255/0.15)] bg-[rgb(4_7_13/0.82)] pb-28 pt-12 sm:pb-12">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-5 sm:px-8 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div className="col-span-2 lg:col-span-1">
          <Wordmark />
          <p className="mt-5 max-w-[34ch] text-[15px] leading-relaxed text-dd-soft">Software op maat uit {COMPANY.city}.</p>
        </div>
        <nav aria-label="Pagina's">
          <h2 className="!font-rajdhani text-[16px] font-bold">Pagina&apos;s</h2>
          <ul className="mt-2">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className={link}>
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Diensten">
          <h2 className="!font-rajdhani text-[16px] font-bold">Diensten</h2>
          <ul className="mt-2">
            {SERVICES.map((s) => (
              <li key={s.id}>
                <Link href={serviceHref(s.id)} className={link}>
                  {s.title}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="col-span-2 lg:col-span-1">
          <h2 className="!font-rajdhani text-[16px] font-bold">Contact</h2>
          <ul className="mt-2">
            <li>
              <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" className={link}>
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
        <p className="col-span-2 text-[13px] text-dd-muted lg:col-span-4">
          © {new Date().getFullYear()} DALFON Digital Technologies
        </p>
      </div>
    </footer>
  );
}
