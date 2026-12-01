import { cx } from "@/components/ui";
import { formatShortDate } from "@/lib/dates";
import { formatUsd, pnlTone, type WeekRow } from "@/lib/trading/logic";

export function WeekList({ rows, today }: { rows: WeekRow[]; today: string }) {
  return (
    <section aria-labelledby="weken-titel" className="mt-8">
      <h2 id="weken-titel" className="mb-1 text-lg font-semibold">
        Per week
      </h2>
      <ul className="divide-y divide-line">
        {rows.map((w) => {
          const tone = pnlTone(w.sum);
          return (
            <li key={w.from} className="flex items-baseline gap-3 py-2.5">
              <p className="w-16 shrink-0 text-[14px] font-medium">Week {w.week}</p>
              <p className="min-w-0 flex-1 truncate text-[13px] text-muted">
                {formatShortDate(w.from, today)} t/m {formatShortDate(w.to, today)}
                {w.count > 0 ? ` · ${w.count} ${w.count === 1 ? "trade" : "trades"}` : ""}
              </p>
              <p
                className={cx(
                  "shrink-0 text-[15px] font-semibold tabular-nums",
                  w.count === 0 ? "text-faint" : tone === "win" ? "text-ok" : tone === "loss" ? "text-bad" : "text-muted",
                )}
              >
                {w.count === 0 ? "–" : formatUsd(w.sum)}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
