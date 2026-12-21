"use client";

import { NAV } from "@/lib/digital/content";
import { useDD } from "@/lib/digital/store";
import { SettingsMenu } from "./SettingsMenu";
import { Wordmark } from "./Wordmark";

/** Bovenbalk: woordmerk (doel van de logo-overgang na de intro), menu, instellingen en CTA. */
export function Navbar() {
  const intro = useDD((s) => s.intro);
  const hidden = intro === "playing" || intro === "loading";
  return (
    <header
      data-navbar
      className={`fixed inset-x-0 top-0 z-40 transition-opacity duration-500 ${hidden ? "pointer-events-none opacity-0" : "opacity-100"}`}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
        <a href="#top" data-nav-logo className="rounded-md" aria-label="DALFON Digital Technologies, naar boven">
          <Wordmark />
        </a>
        <nav aria-label="Hoofdmenu" className="hidden items-center gap-1 lg:flex">
          {NAV.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              className="rounded-md px-3 py-2 font-rajdhani text-[14px] font-semibold uppercase tracking-[0.16em] text-dd-muted transition-colors hover:text-dd-cyan"
            >
              {n.label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <SettingsMenu />
          <a href="#contact" className="dd-btn dd-btn-primary hidden !h-10 !px-4 !text-[13px] sm:inline-flex">
            Start een project
          </a>
        </div>
      </div>
    </header>
  );
}
