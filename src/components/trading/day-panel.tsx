import { cx } from "@/components/ui";
import { formatLongDate } from "@/lib/dates";
import { formatUsd, pnlTone, type Trade } from "@/lib/trading/logic";
import { AddTradeForm } from "./trade-form";
import { AutoTradeRow } from "./auto-trade-row";
import { TradeRow } from "./trade-row";

export function DayPanel({ date, trades }: { date: string; trades: Trade[] }) {
  const sum = trades.reduce((acc, t) => acc + t.pnl_cents, 0);
  const tone = pnlTone(sum);

  return (
    <section id="dag" aria-labelledby="dag-titel" className="mt-8 scroll-mt-4">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h2 id="dag-titel" className="text-lg font-semibold first-letter:uppercase">
          {formatLongDate(date)}
        </h2>
        {trades.length > 0 ? (
          <p
            className={cx(
              "text-[17px] font-semibold tabular-nums",
              tone === "win" ? "text-ok" : tone === "loss" ? "text-bad" : "text-muted",
            )}
          >
            {formatUsd(sum)}
            {trades.length > 1 ? (
              <span className="ml-2 text-xs font-normal text-faint">{trades.length} trades</span>
            ) : null}
          </p>
        ) : null}
      </div>
      {trades.length > 0 ? (
        <ul className="mb-4 divide-y divide-line">
          {trades.map((t) =>
            t.source === "auto" ? <AutoTradeRow key={t.id} trade={t} /> : <TradeRow key={t.id} trade={t} />,
          )}
        </ul>
      ) : (
        <p className="mb-4 rounded-xl border border-dashed border-line px-4 py-5 text-center text-muted">
          Nog geen trades op deze dag.
        </p>
      )}
      <AddTradeForm date={date} />
    </section>
  );
}
