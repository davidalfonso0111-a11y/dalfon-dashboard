"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { tabsFor } from "./nav";
import { cx } from "./ui";

/** Tabbladen voor pagina's die in het menu één plek delen (Financiën, Inbox). */
export function SectionTabs({ visible }: { visible: string[] }) {
  const pathname = usePathname();
  const tabs = tabsFor(pathname, visible);
  if (tabs.length < 2) return null;
  return (
    <nav aria-label="Onderdelen" className="mb-5 flex gap-1 overflow-x-auto rounded-xl border border-line bg-panel p-1">
      {tabs.map((t) => (
        <Link
          key={t.to}
          href={t.to}
          aria-current={pathname === t.to ? "page" : undefined}
          className={cx(
            "press flex h-10 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-3 text-sm font-medium",
            pathname === t.to ? "bg-accent/14 text-text" : "text-muted hover:text-text",
          )}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
