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
  { href: "/logboek", label: "Wat deed Eunice", Icon: IconSpark, group: "Systeem" },
  { href: "/n8n", label: "n8n", Icon: IconFlow, group: "Systeem" },
  { href: "/tokens", label: "Tokens", Icon: IconKey, group: "Systeem" },
  { href: "/gebruikers", label: "Gebruikers", Icon: IconUsers, group: "Systeem" },
  { href: "/instellingen", label: "Instellingen", Icon: IconSettings, group: "Systeem" },
] as const satisfies readonly { href: string; label: string; group: NavGroup; Icon: unknown }[];

/** Pagina's die samen één plek in het menu hebben; binnenin wissel je met tabbladen. */
const MERGED = [
  {
    label: "Financiën",
    tabs: [
      { to: "/financien", label: "Overzicht" },
      { to: "/boekhouding", label: "Boekhouding" },
      { to: "/betalingen", label: "Betalingen" },
    ],
  },
  {
    label: "Inbox",
    tabs: [
      { to: "/postvak", label: "Mails" },
      { to: "/voorstellen", label: "Voorstellen" },
      { to: "/logboek", label: "Wat deed Eunice" },
    ],
  },
] as const;

const tabsOf = (m: (typeof MERGED)[number]): { to: string; label: string }[] => [...m.tabs];
const mergedFor = (href: string) => {
  const hit = MERGED.find((m) => tabsOf(m).some((t) => t.to === href));
  return hit ? { label: hit.label, tabs: tabsOf(hit) } : undefined;
};

/** De tabbladen bij deze pagina, alleen wat de gebruiker mag openen. */
export function tabsFor(pathname: string, visible: string[]) {
  return (mergedFor(pathname)?.tabs ?? []).filter((t) => visible.includes(t.to));
}

/** Wat er echt in het menu staat: per samengevoegde groep alleen het eerste tabblad dat je mag zien. */
type MenuItem = { href: string; label: string; group: NavGroup; Icon: (typeof NAV_ITEMS)[number]["Icon"] };

export function menuItems(visible?: string[]): MenuItem[] {
  const all = visible ?? NAV_ITEMS.map((i) => i.href as string);
  return NAV_ITEMS.filter((i) => all.includes(i.href)).flatMap((i): MenuItem[] => {
    const merged = mergedFor(i.href);
    if (!merged) return [i];
    const first = merged.tabs.find((t) => all.includes(t.to));
    return first?.to === i.href ? [{ ...i, label: merged.label }] : [];
  });
}

/** Menu-items per groep, alleen wat deze gebruiker mag zien. Lege groepen vallen weg. */
export function groupedItems(visible?: string[]) {
  return NAV_GROUPS.map((group) => ({
    group,
    items: menuItems(visible).filter((i) => i.group === group),
  })).filter((g) => g.items.length > 0);
}

export function isActiveRoute(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (!pathname.startsWith(href)) return false;
  // Een dieper menu-item (bv. Portfolio onder Projecten) wint van het bovenliggende.
  return !NAV_ITEMS.some((i) => i.href.length > href.length && i.href.startsWith(href) && pathname.startsWith(i.href));
}

/** Actief in het menu: ook als je op een ander tabblad van dezelfde groep staat. */
export function isMenuActive(pathname: string, href: string) {
  return mergedFor(href)?.tabs.some((t) => isActiveRoute(pathname, t.to)) ?? isActiveRoute(pathname, href);
}

/** Het getal bij een menu-item telt de tabbladen samen. */
export function menuBadge(badges: Record<string, number>, href: string) {
  return (mergedFor(href)?.tabs ?? [{ to: href }]).reduce((n, t) => n + (badges[t.to] ?? 0), 0);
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
              const active = isMenuActive(pathname, href);
              const count = menuBadge(badges, href);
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
                  <Badge count={count} />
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

