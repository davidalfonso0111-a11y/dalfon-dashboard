"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CONTACT, HOME, isActive, NAV } from "@/lib/digital/content";
import { SettingsMenu } from "./SettingsMenu";
import { Wordmark } from "./Wordmark";

/** Menu op gsm en tablet: een knop die het paneel met alle pagina's opent. */
function MobileMenu({ path }: { path: string }) {
  // Het menu onthoudt op welke pagina het openging; na een klik op een link is het dus vanzelf dicht.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpenOn(null);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenOn(null);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div ref={root} className="lg:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="dd-menu"
        aria-label={open ? "Menu sluiten" : "Menu openen"}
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
          aria-label="Hoofdmenu"
          className="dd-menu absolute inset-x-3 top-[72px] rounded-2xl border border-[rgb(0_229_255/0.35)] bg-[#040911] p-3 shadow-[0_24px_60px_-20px_rgb(0_229_255/0.45)]"
        >
          {NAV.map((n) => (
            <Link
              key={n.href}
              prefetch
              href={n.href}
              aria-current={isActive(n.href, path) ? "page" : undefined}
              onClick={() => setOpenOn(null)}
              className="flex min-h-[52px] items-center rounded-lg px-4 font-rajdhani text-[20px] font-bold text-dd-text aria-[current]:bg-[rgb(0_229_255/0.1)] aria-[current]:text-dd-cyan"
            >
              {n.label}
            </Link>
          ))}
          <Link prefetch href={CONTACT} onClick={() => setOpenOn(null)} className="dd-btn dd-btn-primary mt-3 w-full">
            Start een project
          </Link>
        </nav>
      ) : null}
    </div>
  );
}

/**
 * Bovenbalk: woordmerk (doel van de logo-overgang na de intro), menu, instellingen en CTA.
 * De pagina's worden vooraf opgehaald (prefetch), zodat wisselen meteen gebeurt.
 * Tijdens de intro verborgen via de stijlregel van introBoot; de intro maakt haar daarna zichtbaar.
 */
export function Navbar() {
  const path = usePathname();
  return (
    <header data-navbar className="fixed inset-x-0 top-0 z-40 bg-gradient-to-b from-[rgb(4_7_13/0.97)] via-[rgb(4_7_13/0.86)] via-70% to-transparent">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <Link prefetch href={HOME} data-nav-logo className="rounded-md" aria-label="DALFON Digital Technologies, naar de homepage">
          <Wordmark />
        </Link>
        <nav aria-label="Hoofdmenu" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              prefetch
              href={n.href}
              aria-current={isActive(n.href, path) ? "page" : undefined}
              className="relative rounded-md px-4 py-2 font-rajdhani text-[17px] font-semibold tracking-[0.03em] text-dd-soft transition-colors after:absolute after:inset-x-4 after:bottom-1 after:h-0.5 after:origin-left after:scale-x-0 after:bg-dd-cyan after:transition-transform after:duration-300 hover:text-dd-cyan aria-[current]:text-dd-text aria-[current]:after:scale-x-100"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <SettingsMenu />
          <Link prefetch href={CONTACT} className="dd-btn dd-btn-primary !hidden !h-10 whitespace-nowrap !px-4 !text-[13px] sm:!inline-flex">
            Start een project
          </Link>
          <MobileMenu path={path} />
        </div>
      </div>
    </header>
  );
}
