import type { ReactNode } from "react";
import Link from "next/link";
import { cx } from "@/components/ui";
import { CountUp } from "@/components/count-up";

/** KPI-kaart: icoon in een afgerond vlak, groot cijfer dat optelt, en een korte toelichting. `hero` krijgt de zachte blauwe glow. */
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
      <div className="flex items-start justify-between gap-2">
        {icon ? (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-accent/14 text-accent-soft sm:h-10 sm:w-10">
            {icon}
          </span>
        ) : null}
      </div>
      {/* de letters krimpen mee met de tegel, zodat een lang bedrag nooit wordt afgekapt */}
      <div className="mt-4 [container-type:inline-size]">
        <p
          className={cx(
            "whitespace-nowrap font-display font-bold leading-tight tabular-nums tracking-[-0.03em]",
            tone === "ok" ? "text-ok" : tone === "bad" ? "text-bad-text" : "text-text",
          )}
          style={{ fontSize: `min(${hero ? 40 : 34}px, ${(100 / (Math.max(5, value.length) * 0.6)).toFixed(1)}cqw)` }}
        >
          <CountUp text={value} />
        </p>
      </div>
      <p className="eyebrow mt-3 !text-[11px] sm:!text-[12px]">{label}</p>
      {sub ? <div className="mt-1 text-xs text-muted">{sub}</div> : null}
    </>
  );
  const cls = cx(
    "card block min-w-0 rounded-2xl border border-line bg-panel p-4 sm:p-5",
    hero && "card-hero",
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
    <section className={cx("card min-w-0 rounded-2xl border border-line bg-panel p-5 sm:p-6", className)}>
      <header className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          {eyebrow ? <p className="eyebrow mb-1">{eyebrow}</p> : null}
          <h2 className="font-display text-[18px] font-bold tracking-[-0.01em]">{title}</h2>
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
              <span className={cx("h-2 w-2 rounded-[3px]", i.bar)} aria-hidden="true" />
              <span className="font-medium">{i.label}</span>
              {i.sub ? <span className="text-xs text-faint">{i.sub}</span> : null}
            </span>
            <span className="font-semibold tabular-nums">{i.display}</span>
          </div>
          <div className="balk3d mt-1.5 h-3.5 overflow-hidden rounded-full bg-raised" aria-hidden="true">
            <div
              className={cx("balk3d-vul h-full rounded-full", i.bar)}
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
      className={cx("balk3d h-3.5 overflow-hidden rounded-full bg-raised", className)}
    >
      <div
        className={cx("balk3d-vul live-bar h-full rounded-full", v >= 100 ? "bg-ok" : "bg-gradient-to-r from-accent to-accent-2")}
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
    <nav className="mb-6 inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-line bg-raised p-1" aria-label="Weergave">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={t.href}
          aria-current={t.id === active ? "page" : undefined}
          className={cx(
            "press flex h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold",
            t.id === active ? "bg-panel text-text shadow-[0_1px_3px_rgb(0_0_0/0.25),0_0_0_1px_var(--color-line-strong)]" : "text-muted hover:text-text",
          )}
        >
          {t.label}
          {t.count !== undefined ? (
            <span
              className={cx(
                "rounded-full px-1.5 text-[11px] tabular-nums",
                t.id === active ? "bg-accent/14 text-accent-soft" : "bg-panel text-faint",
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
