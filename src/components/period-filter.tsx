import Link from "next/link";
import { cx } from "@/components/ui";
import { DEFAULT_PERIOD, PERIODS, PERIOD_LABEL, periodHref, type Period } from "@/lib/period";

/** Dezelfde periodeknoppen op elke pagina: Vandaag · Week · Maand · 6 maanden · Jaar · Alles. */
export function PeriodFilter({
  path,
  active,
  keep,
  fallback = DEFAULT_PERIOD,
  className,
}: {
  path: string;
  active: Period;
  /** Andere zoekparameters die behouden moeten blijven (bv. weergave). */
  keep?: Record<string, string | undefined>;
  /** De periode van deze pagina zonder ?periode= (standaard Maand). */
  fallback?: Period;
  className?: string;
}) {
  return (
    <nav
      aria-label="Periode"
      className={cx("mb-6 flex gap-1 overflow-x-auto rounded-xl border border-line bg-panel p-1", className)}
    >
      {PERIODS.map((p) => (
        <Link
          key={p}
          href={periodHref(path, p, keep, fallback)}
          scroll={false}
          aria-current={p === active ? "page" : undefined}
          className={cx(
            "flex h-8 shrink-0 flex-1 items-center justify-center rounded-lg px-3 text-[13px] font-medium transition-colors",
            p === active ? "bg-accent text-accent-ink" : "text-muted hover:bg-raised hover:text-text",
          )}
        >
          {PERIOD_LABEL[p]}
        </Link>
      ))}
    </nav>
  );
}
