"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconClose, IconExternal, IconMenu } from "./icons";
import { Badge, groupedItems, isMenuActive, menuBadge } from "./nav";
import { SYNCER_URL } from "@/lib/links";
import { cx } from "./ui";

/**
 * Hamburgermenu voor gsm: een knop in de bovenbalk die een paneel opent met alle pagina's.
 * `footer` (server-gerenderd) bevat Instellingen, thema en Uitloggen.
 */
export function MobileMenu({
  badges = {},
  visible,
  footer,
}: {
  badges?: Record<string, number>;
  visible?: string[];
  footer: ReactNode;
}) {
  const pathname = usePathname();
  // Het menu is open voor de pagina waarop je het opende. Navigeer je (ook via Instellingen of Uitloggen),
  // dan is het vanzelf weer dicht, zonder effect.
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;
  const setOpen = (value: boolean) => setOpenPath(value ? pathname : null);
  const openButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const total = Object.values(badges).reduce((n, c) => n + c, 0);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpenPath(null);
        openButton.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function close() {
    setOpen(false);
  }

  return (
    <div className="md:hidden">
      <button
        ref={openButton}
        type="button"
        onClick={() => setOpen(true)}
        aria-label={total ? `Menu openen (${total} nieuw)` : "Menu openen"}
        aria-expanded={open}
        aria-controls="mobile-menu"
        className="relative flex h-10 w-10 items-center justify-center rounded-lg text-text hover:bg-raised"
      >
        <IconMenu width={24} height={24} />
        {total ? <span className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" /> : null}
      </button>

      {open
        ? createPortal(
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Menu sluiten"
            onClick={close}
            className="absolute inset-0 bg-black/55"
          />
          <div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute inset-y-0 right-0 flex h-dvh w-[min(20rem,88vw)] flex-col border-l border-line bg-panel pb-[env(safe-area-inset-bottom)] shadow-2xl"
          >
            <div className="flex h-14 shrink-0 items-center justify-between border-b border-line px-4">
              <span className="text-sm font-medium text-muted">Menu</span>
              <button
                ref={closeButton}
                type="button"
                onClick={() => {
                  close();
                  openButton.current?.focus();
                }}
                aria-label="Menu sluiten"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-text"
              >
                <IconClose />
              </button>
            </div>

            <nav aria-label="Hoofdmenu" className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
              {groupedItems(visible).map(({ group, items }) => (
                <div key={group} className="mb-4">
                  <p className="eyebrow mb-1 px-3 !text-[10px] !text-faint">{group}</p>
                  <ul className="space-y-0.5">
                    {items.map(({ href, label, Icon }) => {
                      const active = isMenuActive(pathname, href);
                      return (
                        <li key={href}>
                          <Link
                            href={href}
                            onClick={close}
                            aria-current={active ? "page" : undefined}
                            className={cx(
                              "flex h-12 items-center gap-3 rounded-lg px-3 text-[16px] font-medium",
                              active ? "bg-accent/12 text-text" : "text-muted hover:bg-raised/60 hover:text-text",
                            )}
                          >
                            <Icon className={active ? "text-accent-soft" : undefined} />
                            {label}
                            <Badge count={menuBadge(badges, href)} />
                          </Link>
                          {href === "/trading" ? (
                            <a
                              href={SYNCER_URL}
                              className="flex h-12 items-center gap-3 rounded-lg px-3 text-[16px] font-medium text-muted hover:bg-raised/60 hover:text-text"
                            >
                              <IconExternal />
                              Trade syncer
                            </a>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>

            <div className="shrink-0 border-t border-line px-4 py-3">{footer}</div>
          </div>
        </div>,
        document.body,
      )
        : null}
    </div>
  );
}
