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
      className={cx("mb-5 flex gap-0.5 overflow-x-auto rounded-xl border border-line bg-raised p-1 sm:mb-6 sm:w-fit sm:gap-1", className)}
    >
      {PERIODS.map((p) => (
        <Link
          key={p}
          href={periodHref(path, p, keep, fallback)}
          scroll={false}
          aria-current={p === active ? "page" : undefined}
          className={cx(
            "press flex h-9 shrink-0 flex-1 items-center justify-center whitespace-nowrap rounded-lg px-2 text-[13px] font-semibold sm:h-8 sm:flex-none sm:px-3",
            p === active
              ? "bg-panel text-text shadow-[0_1px_3px_rgb(0_0_0/0.25),0_0_0_1px_var(--color-line-strong)]"
              : "text-muted hover:text-text",
          )}
        >
          <span className="sm:hidden">{PERIOD_SHORT[p]}</span>
          <span className="hidden sm:inline">{PERIOD_LABEL[p]}</span>
        </Link>
      ))}
    </nav>
  );
}
