"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS, isActiveRoute } from "./nav";
import { cx } from "./ui";

/** De vijf plekken die je op gsm het vaakst opent, altijd binnen duimbereik. */
const QUICK = ["/", "/taken", "/projecten", "/trading", "/financien"] as const;

const SHORT: Record<string, string> = { "/": "Overzicht", "/financien": "Financiën" };

/** Onderbalk op gsm (verborgen vanaf tablet). Toont alleen wat deze gebruiker mag openen. */
export function BottomBar({ visible }: { visible: string[] }) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((i) => (QUICK as readonly string[]).includes(i.href) && visible.includes(i.href));
  if (items.length < 2) return null;

  return (
    <nav
      aria-label="Snel naar"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-panel/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="mx-auto flex max-w-md">
        {items.map(({ href, label, Icon }) => {
          const active = isActiveRoute(pathname, href);
          return (
            <li key={href} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] font-medium",
                  active ? "text-accent-soft" : "text-muted hover:text-text",
                )}
              >
                <Icon width={20} height={20} aria-hidden="true" />
                <span className="max-w-full truncate px-1">{SHORT[href] ?? label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
