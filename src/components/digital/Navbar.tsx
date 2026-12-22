"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { href, isActive, NAV } from "@/lib/digital/i18n/routes";
import { useSite } from "@/lib/digital/i18n/useSite";
import { LanguageMenu } from "./LanguageMenu";
import { SettingsMenu } from "./SettingsMenu";
import { useDismiss } from "./ui/useDismiss";
import { Wordmark } from "./Wordmark";

/** Menu op gsm en tablet: een knop die het paneel met alle pagina's opent. */
function MobileMenu() {
  const path = usePathname();
  const { lang, page, ui } = useSite();
  // Het menu onthoudt op welke pagina het openging; na een klik op een link is het dus vanzelf dicht.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const { root, button } = useDismiss(open, () => setOpenOn(null));

  return (
    <div ref={root} className="lg:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="dd-menu"
        aria-label={open ? ui.menuClose : ui.menuOpen}
        onClick={() => setOpenOn(open ? null : path)}
        className="flex h-11 w-11 items-center justify-center rounded-lg border border-[rgb(0_229_255/0.35)] text-dd-text"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {open ? (
        <nav
          id="dd-menu"
          aria-label={ui.menu}
          className="dd-menu absolute inset-x-3 top-[72px] rounded-2xl border border-[rgb(0_229_255/0.35)] bg-[#040911] p-3 shadow-[0_24px_60px_-20px_rgb(0_229_255/0.45)]"
        >
          {NAV.map((n) => (
            <Link
              key={n}
              prefetch
              href={href(lang, n)}
              aria-current={isActive(n, page) ? "page" : undefined}
              onClick={() => setOpenOn(null)}
              className="flex min-h-[52px] items-center rounded-lg px-4 font-rajdhani text-[20px] font-bold text-dd-text aria-[current]:bg-[rgb(0_229_255/0.1)] aria-[current]:text-dd-cyan"
            >
              {ui.nav[n]}
            </Link>
          ))}
          <Link prefetch href={href(lang, "contact")} onClick={() => setOpenOn(null)} className="dd-btn dd-btn-primary mt-3 w-full">
            {ui.start}
          </Link>
        </nav>
      ) : null}
    </div>
  );
}

/**
 * Bovenbalk: woordmerk (doel van de logo-overgang na de intro), menu, taalkeuze, instellingen en CTA.
 * De pagina's worden vooraf opgehaald (prefetch), zodat wisselen meteen gebeurt.
 * Tijdens de intro verborgen via de stijlregel van introBoot; de intro maakt haar daarna zichtbaar.
 */
export function Navbar() {
  const { lang, page, ui } = useSite();
  return (
    <header data-navbar className="fixed inset-x-0 top-0 z-40 bg-gradient-to-b from-[rgb(4_7_13/0.97)] via-[rgb(4_7_13/0.86)] via-70% to-transparent">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Link prefetch href={href(lang, "home")} data-nav-logo className="rounded-md" aria-label={ui.home}>
          <Wordmark />
        </Link>
        <nav aria-label={ui.menu} className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n}
              prefetch
              href={href(lang, n)}
              aria-current={isActive(n, page) ? "page" : undefined}
              className="relative rounded-md px-4 py-2 font-rajdhani text-[17px] font-semibold tracking-[0.03em] text-dd-soft transition-colors after:absolute after:inset-x-4 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-dd-cyan after:transition-transform after:duration-300 hover:text-dd-cyan aria-[current]:text-dd-text aria-[current]:after:scale-x-100"
            >
              {ui.nav[n]}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LanguageMenu />
          <SettingsMenu />
          <Link prefetch href={href(lang, "contact")} className="dd-btn dd-btn-primary !hidden !h-10 whitespace-nowrap !px-4 !text-[13px] sm:!inline-flex">
            {ui.start}
          </Link>
          <MobileMenu />
        </div>
      </div>
    </header>
  );
}
