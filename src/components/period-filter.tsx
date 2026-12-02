import Link from "next/link";
import { cx } from "@/components/ui";
import { DEFAULT_PERIOD, PERIODS, PERIOD_LABEL, PERIOD_SHORT, periodHref, type Period } from "@/lib/period";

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
      className={cx("mb-5 flex gap-0.5 overflow-x-auto rounded-xl border border-line bg-panel p-1 sm:mb-6 sm:gap-1", className)}
    >
      {PERIODS.map((p) => (
        <Link
          key={p}
          href={periodHref(path, p, keep, fallback)}
          scroll={false}
          aria-current={p === active ? "page" : undefined}
          className={cx(
            "flex h-9 shrink-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-2 text-[13px] font-medium transition-colors sm:h-8 sm:px-3",
            p === active ? "bg-accent text-accent-ink" : "text-muted hover:bg-raised hover:text-text",
          )}
        >
          <span className="sm:hidden">{PERIOD_SHORT[p]}</span>
          <span className="hidden sm:inline">{PERIOD_LABEL[p]}</span>
        </Link>
      ))}
    </nav>
  );
}
