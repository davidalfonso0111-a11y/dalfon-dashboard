import type { ReactNode } from "react";
import Link from "next/link";
import { cx } from "@/components/ui";

/** Kaart met een groot cijfer (KPI). `hero` krijgt de blauwe lijn uit de huisstijl. */
export function StatTile({
  label,
  value,
  sub,
  hero,
  tone,
  href,
  icon,
  className,
}: {
  label: string;
  value: string;
  sub?: ReactNode;
  hero?: boolean;
  tone?: "ok" | "bad" | "default";
  href?: string;
  icon?: ReactNode;
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        <p className="eyebrow !text-[10px] !tracking-[0.1em] !text-muted sm:!tracking-[0.16em]">{label}</p>
        {icon ? <span className="text-accent-soft">{icon}</span> : null}
      </div>
      <p
        className={cx(
          "mt-2 truncate font-display font-bold tabular-nums tracking-[-0.02em]",
          hero ? "text-[19px] sm:text-[30px]" : "text-[19px] sm:text-[24px]",
          tone === "ok" ? "text-ok" : tone === "bad" ? "text-bad-text" : "text-text",
        )}
      >
        {value}
      </p>
      {sub ? <div className="mt-1 text-xs text-faint">{sub}</div> : null}
    </>
  );
  const cls = cx(
    "block min-w-0 rounded-2xl border border-line bg-panel p-3.5 transition-colors sm:p-4",
    hero && "card-hero",
    href && "hover:border-line-strong hover:bg-raised/40",
    className,
  );
  return href ? (
    <Link href={href} className={cls}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Paneel met titel en optionele link rechts. */
export function Panel({
  title,
  eyebrow,
  action,
  children,
  className,
}: {
  title: string;
  eyebrow?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-5", className)}>
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          {eyebrow ? <p className="eyebrow mb-1 !text-[10px]">{eyebrow}</p> : null}
          <h2 className="font-display text-[17px] font-bold">{title}</h2>
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

/** Horizontale balken met label en waarde, bv. per bron of per platform. */
export function BarList({
  items,
}: {
  items: { key: string; label: string; value: number; display: string; bar: string; sub?: string }[];
}) {
  const max = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  return (
    <ul className="space-y-3">
      {items.map((i) => (
        <li key={i.key}>
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex items-center gap-2">
              <span className={cx("h-2.5 w-2.5 rounded-sm", i.bar)} aria-hidden="true" />
              <span className="font-medium">{i.label}</span>
              {i.sub ? <span className="text-xs text-faint">{i.sub}</span> : null}
            </span>
            <span className="font-semibold tabular-nums">{i.display}</span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-raised" aria-hidden="true">
            <div
              className={cx("h-full rounded-full", i.bar)}
              style={{ width: `${Math.round((Math.abs(i.value) / max) * 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Voortgangsbalk 0–100. */
export function ProgressBar({ value, className }: { value: number; className?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      className={cx("h-2 overflow-hidden rounded-full bg-raised", className)}
    >
      <div
        className={cx("h-full rounded-full", v >= 100 ? "bg-ok" : "bg-accent")}
        style={{ width: `${v}%` }}
      />
    </div>
  );
}

/** Rustige tabs als links (bv. ?weergave=intern). */
export function LinkTabs({
  tabs,
  active,
}: {
  tabs: { id: string; label: string; href: string; count?: number }[];
  active: string;
}) {
  return (
    <nav className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-line bg-panel p-1" aria-label="Weergave">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          aria-current={t.id === active ? "page" : undefined}
          className={cx(
            "flex h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-medium transition-colors",
            t.id === active ? "bg-accent text-accent-ink" : "text-muted hover:bg-raised hover:text-text",
          )}
        >
          {t.label}
          {t.count !== undefined ? (
            <span
              className={cx(
                "rounded-full px-1.5 text-[11px] tabular-nums",
                t.id === active ? "bg-white/20" : "bg-raised text-faint",
              )}
            >
              {t.count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
