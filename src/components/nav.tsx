"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconBulb,
  IconCalendar,
  IconCoins,
  IconFlow,
  IconInbox,
  IconKey,
  IconLedger,
  IconProjects,
  IconTasks,
  IconSettings,
  IconToday,
  IconUsers,
  IconWallet,
} from "./icons";
import { cx } from "./ui";

export const NAV_ITEMS = [
  { href: "/", label: "Vandaag", Icon: IconToday },
  { href: "/taken", label: "Taken", Icon: IconTasks },
  { href: "/ideeen", label: "Ideeën", Icon: IconBulb },
  { href: "/postvak", label: "AI-postvak", Icon: IconInbox },
  { href: "/betalingen", label: "Betalingen", Icon: IconWallet },
  { href: "/trading", label: "Trading", Icon: IconCalendar },
  { href: "/financien", label: "Financiën", Icon: IconCoins },
  { href: "/boekhouding", label: "Boekhouding", Icon: IconLedger },
  { href: "/projecten", label: "Projecten", Icon: IconProjects },
  { href: "/n8n", label: "n8n", Icon: IconFlow },
  { href: "/tokens", label: "Tokens", Icon: IconKey },
  { href: "/gebruikers", label: "Gebruikers", Icon: IconUsers },
  { href: "/instellingen", label: "Instellingen", Icon: IconSettings },
] as const;

export function isActiveRoute(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Verticale navigatie voor computer. */
export function SideNav({
  badges = {},
  visible,
}: {
  badges?: Record<string, number>;
  /** Welke menu-items deze gebruiker mag zien (leeg of weg = alles). */
  visible?: string[];
}) {
  const pathname = usePathname();
  return (
    <nav aria-label="Hoofdmenu" className="space-y-0.5">
      {NAV_ITEMS.filter((i) => !visible || visible.includes(i.href)).map(({ href, label, Icon }) => {
        const active = isActiveRoute(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "flex h-10 items-center gap-3 rounded-lg px-3 text-[15px] transition-colors",
              active
                ? "bg-raised text-text"
                : "text-muted hover:bg-raised/60 hover:text-text",
            )}
          >
            <Icon className={active ? "text-accent" : undefined} />
            {label}
            <Badge count={badges[href]} />
          </Link>
        );
      })}
    </nav>
  );
}

/** Klein getal naast een menu-item, bv. het aantal nieuwe voorstellen in het postvak. */
export function Badge({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span
      aria-label={`${count} nieuw`}
      className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-ink"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

