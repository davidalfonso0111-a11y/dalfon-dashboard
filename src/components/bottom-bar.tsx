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
      className="fixed inset-x-2.5 bottom-[max(10px,env(safe-area-inset-bottom))] z-30 rounded-[22px] border border-line-strong bg-shell/85 p-1.5 shadow-[0_14px_40px_-12px_rgb(0_0_0/0.55)] backdrop-blur-xl md:hidden"
    >
      <ul className="mx-auto flex max-w-md gap-1">
        {items.map(({ href, label, Icon }) => {
          const active = isActiveRoute(pathname, href);
          return (
            <li key={href} className="min-w-0 flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "press flex h-[52px] flex-col items-center justify-center gap-1 rounded-2xl text-[10.5px] font-semibold",
                  active ? "bg-accent/14 text-text [&_svg]:text-accent-soft" : "text-muted hover:text-text",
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
