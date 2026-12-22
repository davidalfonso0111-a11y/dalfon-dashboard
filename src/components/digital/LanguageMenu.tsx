"use client";

import { useState } from "react";
import Link from "next/link";
import { href, LANGS } from "@/lib/digital/i18n/routes";
import { UI } from "@/lib/digital/i18n/ui";
import { useSite } from "@/lib/digital/i18n/useSite";
import { useDismiss } from "./ui/useDismiss";

/** Taalkeuze in de bovenbalk. Je blijft op dezelfde pagina en op dezelfde plek; alleen de taal wisselt. */
export function LanguageMenu() {
  const { lang, page, ui } = useSite();
  const [open, setOpen] = useState(false);
  const { root, button } = useDismiss(open, () => setOpen(false));

  return (
    <div ref={root} className="relative">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="dd-languages"
        aria-label={`${ui.language}: ${ui.name}`}
        onClick={() => setOpen(!open)}
        className="flex h-11 items-center gap-1 rounded-lg border border-[rgb(0_229_255/0.25)] px-2.5 font-rajdhani text-[16px] font-bold tracking-[0.04em] text-dd-text transition-colors hover:border-dd-cyan hover:text-dd-cyan"
      >
        {lang.toUpperCase()}
        <svg className={`transition-transform ${open ? "rotate-180" : ""}`} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open ? (
        <ul id="dd-languages" className="dd-menu absolute right-0 top-[52px] w-44 rounded-xl border border-[rgb(0_229_255/0.35)] bg-[#040911] p-1.5 shadow-[0_24px_60px_-20px_rgb(0_229_255/0.45)]">
          {LANGS.map((l) => (
            <li key={l}>
              <Link
                href={href(l, page ?? "home")}
                scroll={false}
                hrefLang={l}
                lang={l}
                aria-current={l === lang ? "true" : undefined}
                onClick={() => setOpen(false)}
                className="flex min-h-11 items-center justify-between rounded-lg px-3 font-rajdhani text-[17px] font-semibold text-dd-text hover:bg-[rgb(0_229_255/0.08)] aria-[current]:text-dd-cyan"
              >
                {UI[l].name}
                {l === lang ? (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
