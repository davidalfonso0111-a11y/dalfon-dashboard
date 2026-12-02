"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IconBulb,
  IconClip,
  IconCoins,
  IconFlow,
  IconGrid,
  IconInbox,
  IconKey,
  IconLedger,
  IconBriefcase,
  IconProjects,
  IconTasks,
  IconSettings,
  IconTrend,
  IconUsers,
  IconWallet,
} from "./icons";
import { cx } from "./ui";

export const NAV_GROUPS = ["Werk", "Verdienen", "Systeem"] as const;
export type NavGroup = (typeof NAV_GROUPS)[number];

export const NAV_ITEMS = [
  { href: "/", label: "Overzicht", Icon: IconGrid, group: "Werk" },
  { href: "/taken", label: "Taken", Icon: IconTasks, group: "Werk" },
  { href: "/ideeen", label: "Ideeën", Icon: IconBulb, group: "Werk" },
  { href: "/projecten", label: "Projecten", Icon: IconProjects, group: "Werk" },
  { href: "/projecten/portfolio", label: "Portfolio", Icon: IconBriefcase, group: "Werk" },
  { href: "/clipping", label: "AI Clipper", Icon: IconClip, group: "Verdienen" },
  { href: "/trading", label: "Trading", Icon: IconTrend, group: "Verdienen" },
  { href: "/financien", label: "Financiën", Icon: IconCoins, group: "Verdienen" },
  { href: "/boekhouding", label: "Boekhouding", Icon: IconLedger, group: "Verdienen" },
  { href: "/betalingen", label: "Betalingen", Icon: IconWallet, group: "Verdienen" },
  { href: "/postvak", label: "AI-postvak", Icon: IconInbox, group: "Systeem" },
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
    <nav aria-label="Hoofdmenu" className="space-y-5">
      {groupedItems(visible).map(({ group, items }) => (
        <div key={group}>
          <p className="eyebrow mb-1.5 px-3 !text-[10px] !text-faint">{group}</p>
          <div className="space-y-0.5">
            {items.map(({ href, label, Icon }) => {
              const active = isActiveRoute(pathname, href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cx(
                    "group relative flex h-10 items-center gap-3 rounded-lg px-3 text-[14.5px] font-medium transition-colors",
                    active
                      ? "bg-accent/12 text-text before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-accent"
                      : "text-muted hover:bg-raised/70 hover:text-text",
                  )}
                >
                  <Icon className={active ? "text-accent-soft" : "text-faint group-hover:text-text"} />
                  {label}
                  <Badge count={badges[href]} />
                </Link>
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
      className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[11px] font-semibold text-accent-ink"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

