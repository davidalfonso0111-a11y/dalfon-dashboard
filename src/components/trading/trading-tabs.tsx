import Link from "next/link";
import { IconExternal } from "@/components/icons";
import { SYNCER_URL } from "@/lib/links";
import { cx } from "@/components/ui";

const TABS = [
  { key: "kalender", href: "/trading", label: "Kalender" },
  { key: "payouts", href: "/trading/payouts", label: "Payouts" },
  { key: "certificaten", href: "/trading/certificaten", label: "Certificaten" },
] as const;

export function TradingTabs({ active }: { active: "kalender" | "payouts" | "certificaten" }) {
  return (
    <nav aria-label="Trading" className="mb-4 flex gap-1 rounded-lg border border-line bg-panel p-1">
      {TABS.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={t.key === active ? "page" : undefined}
          className={cx(
            "flex h-9 flex-1 items-center justify-center rounded-md text-sm font-medium",
            t.key === active ? "bg-accent text-accent-ink" : "text-muted hover:text-text",
          )}
        >
          {t.label}
        </Link>
      ))}
      <a
        href={SYNCER_URL}
        className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md text-sm font-medium text-muted hover:text-text"
      >
        Syncer
        <IconExternal width={14} height={14} aria-hidden="true" />
      </a>
    </nav>
  );
}
