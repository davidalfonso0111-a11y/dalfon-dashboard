"use client";

import { Fragment } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconBulb,
  IconCalendar,
  IconClip,
  IconExternal,
  IconCoins,
  IconFlow,
  IconGrid,
  IconInbox,
  IconKey,
  IconLedger,
  IconBriefcase,
  IconProjects,
  IconSend,
  IconSpark,
  IconTasks,
  IconSettings,
  IconTrend,
  IconUsers,
  IconWallet,
} from "./icons";
import { SYNCER_URL } from "@/lib/links";
import { cx } from "./ui";

export const NAV_GROUPS = ["Werk", "Verdienen", "Systeem"] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

export const NAV_ITEMS = [
  { href: "/", label: "Overzicht", Icon: IconGrid, group: "Werk" },
  { href: "/taken", label: "Taken", Icon: IconTasks, group: "Werk" },
  { href: "/agenda", label: "Agenda", Icon: IconCalendar, group: "Werk" },
  { href: "/ideeen", label: "Ideeën", Icon: IconBulb, group: "Werk" },
  { href: "/projecten", label: "Projecten", Icon: IconProjects, group: "Werk" },
  { href: "/projecten/portfolio", label: "Portfolio", Icon: IconBriefcase, group: "Werk" },
  { href: "/clipping", label: "AI Clipper", Icon: IconClip, group: "Verdienen" },
  { href: "/trading", label: "Trading", Icon: IconTrend, group: "Verdienen" },
  { href: "/financien", label: "Financiën", Icon: IconCoins, group: "Verdienen" },
  { href: "/boekhouding", label: "Boekhouding", Icon: IconLedger, group: "Verdienen" },
  { href: "/betalingen", label: "Betalingen", Icon: IconWallet, group: "Verdienen" },
  { href: "/aanvragen", label: "Aanvragen", Icon: IconSend, group: "Verdienen" },
  { href: "/postvak", label: "AI-postvak", Icon: IconInbox, group: "Systeem" },
  { href: "/voorstellen", label: "Voorstellen", Icon: IconSpark, group: "Systeem" },
  { href: "/n8n", label: "n8n", Icon: IconFlow, group: "Systeem" },
  { href: "/tokens", label: "Tokens", Icon: IconKey, group: "Systeem" },
  { href: "/gebruikers", label: "Gebruikers", Icon: IconUsers, group: "Systeem" },
  { href: "/instellingen", label: "Instellingen", Icon: IconSettings, group: "Systeem" },
] as const satisfies readonly { href: string; label: string; group: NavGroup; Icon: unknown }[];

/** Menu-items per groep, alleen wat deze gebruiker mag zien. Lege groepen vallen weg. */
export function groupedItems(visible?: string[]) {
  return NAV_GROUPS.map((group) => ({
    group,
    items: NAV_ITEMS.filter((i) => i.group === group && (!visible || visible.includes(i.href))),
  })).filter((g) => g.items.length > 0);
}

export function isActiveRoute(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (!pathname.startsWith(href)) return false;
  // Een dieper menu-item (bv. Portfolio onder Projecten) wint van het bovenliggende.
  return !NAV_ITEMS.some((i) => i.href.length > href.length && i.href.startsWith(href) && pathname.startsWith(i.href));
}

/** Verticale navigatie voor computer. Labels verdwijnen in de ingeklapte zijbalk (alleen iconen). */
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
    <nav aria-label="Hoofdmenu" className="space-y-4">
      {groupedItems(visible).map(({ group, items }) => (
        <div key={group}>
          <p className="nav-label mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-faint">{group}</p>
          <div className="space-y-0.5">
            {items.map(({ href, label, Icon }) => {
              const active = isActiveRoute(pathname, href);
              return (
                <Fragment key={href}>
                <Link
                  href={href}
                  title={label}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "nav-link group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium whitespace-nowrap transition-colors duration-150",
                    active
                      ? "bg-accent/14 text-text before:absolute before:inset-y-2 before:-left-3 before:w-[3px] before:rounded-r-full before:bg-accent before:shadow-[0_0_12px_1px_var(--color-accent)]"
                      : "text-muted hover:bg-raised hover:text-text",
                  )}
                >
                  <Icon width={18} height={18} className={active ? "text-accent-soft" : "text-faint group-hover:text-text"} />
                  <span className="nav-label">{label}</span>
                  <Badge count={badges[href]} />
                </Link>
                {href === "/trading" ? (
                  <a
                    href={SYNCER_URL}
                    title="Trade syncer"
                    className="nav-link group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[14px] font-medium whitespace-nowrap text-muted transition-colors duration-150 hover:bg-raised hover:text-text"
                  >
                    <IconExternal width={18} height={18} className="text-faint group-hover:text-text" />
                    <span className="nav-label">Trade syncer</span>
                  </a>
                ) : null}
                </Fragment>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

/** Klein getal naast een menu-item, bv. het aantal nieuwe voorstellen in het postvak. */
export function Badge({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span
      aria-label={`${count} nieuw`}
      className="nav-badge ml-auto flex h-5 min-w-5 items-center justify-center rounded-full border border-line-strong bg-raised px-1.5 font-mono text-[11px] font-medium text-muted"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

