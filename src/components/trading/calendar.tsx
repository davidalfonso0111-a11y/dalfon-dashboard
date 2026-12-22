import Link from "next/link";
import { IconChevron } from "@/components/icons";
import { cx } from "@/components/ui";
import {
  formatUsd,
  monthLabel,
  pnlTone,
  shiftMonth,
  type DayTotal,
  type OutcomeCount,
  outcomeSummary,
  type GridDay,
  type MonthStats,
  type PnlTone,
} from "@/lib/trading/logic";

const WEEKDAYS = ["Ma", "Di", "Wo", "Do", "Vr", "Za", "Zo"];

const cellTone: Record<PnlTone, string> = {
  win: "bg-ok/10 text-ok",
  loss: "bg-bad/10 text-bad",
  flat: "bg-raised text-muted",
};

const iconLink =
  "flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-raised hover:text-text";

export function MonthNav({ ym, todayMonth }: { ym: string; todayMonth: string }) {
  return (
    <div className="mb-4 flex items-center gap-1">
      <Link href={`/trading?m=${shiftMonth(ym, -1)}`} aria-label="Vorige maand" className={iconLink}>
        <IconChevron width={20} height={20} className="rotate-180" />
      </Link>
      <h2 className="min-w-0 flex-1 text-xl font-semibold capitalize [font-stretch:92%]">
        {monthLabel(ym)}
      </h2>
      {ym !== todayMonth ? (
        <Link
          href="/trading"
          className="mr-1 rounded-lg px-3 py-2 text-sm text-muted hover:bg-raised hover:text-text"
        >
          Vandaag
        </Link>
      ) : null}
      <Link href={`/trading?m=${shiftMonth(ym, 1)}`} aria-label="Volgende maand" className={iconLink}>
        <IconChevron width={20} height={20} />
      </Link>
    </div>
  );
}

export function MonthStatsBar({ stats }: { stats: MonthStats }) {
  const tone = pnlTone(stats.sum);
  return (
    <div className="mb-6 card rounded-2xl border border-line bg-panel px-5 py-4">
      <p className="text-sm text-muted">Resultaat deze maand</p>
      <p
        className={cx(
          "text-[34px] font-semibold leading-tight tabular-nums [font-stretch:92%]",
          tone === "win" ? "text-ok" : tone === "loss" ? "text-bad" : "text-text",
        )}
      >
        {formatUsd(stats.sum)}
      </p>
      <p className="mt-1 text-[14px] text-muted">
        {stats.count} {stats.count === 1 ? "trade" : "trades"} · {stats.greenDays} groene{" "}
        {stats.greenDays === 1 ? "dag" : "dagen"} · {stats.redDays} rode{" "}
        {stats.redDays === 1 ? "dag" : "dagen"}
      </p>
    </div>
  );
}

export function Calendar({
  ym,
  grid,
  totals,
  outcomes,
  today,
  selected,
}: {
  ym: string;
  grid: GridDay[][];
  totals: Map<string, DayTotal>;
  outcomes: Map<string, OutcomeCount>;
  today: string;
  selected: string | null;
}) {
  return (
    <div role="grid" aria-label={`Kalender ${monthLabel(ym)}`}>
      <div role="row" className="mb-1 grid grid-cols-7 gap-1 text-center text-xs text-faint">
        {WEEKDAYS.map((d) => (
          <div key={d} role="columnheader" className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="space-y-1">
        {grid.map((week) => (
          <div key={week[0].date} role="row" className="grid grid-cols-7 gap-1">
            {week.map((day) => {
              if (!day.inMonth) {
                return <div key={day.date} role="gridcell" aria-hidden="true" className="min-h-[58px] md:min-h-[84px]" />;
              }
              const total = totals.get(day.date);
              const outcome = outcomes.get(day.date);
              const isToday = day.date === today;
              const isSelected = day.date === selected;
              const dayNumber = Number(day.date.slice(8, 10));
              const tone = total ? pnlTone(total.sum) : null;

              return (
                <Link
                  key={day.date}
                  role="gridcell"
                  href={`/trading?m=${ym}&d=${day.date}#dag`}
                  aria-label={
                    total
                      ? `${dayNumber}, ${formatUsd(total.sum)}, ${total.count} ${total.count === 1 ? "trade" : "trades"}${outcome ? ` (${outcomeSummary(outcome)})` : ""}`
                      : `${dayNumber}, geen trades`
                  }
                  aria-current={isToday ? "date" : undefined}
                  aria-selected={isSelected}
                  className={cx(
                    "flex min-h-[58px] flex-col rounded-lg border p-1.5 text-left transition-colors md:min-h-[84px] md:p-2",
                    isSelected
                      ? "border-accent"
                      : isToday
                        ? "border-line-strong"
                        : "border-transparent hover:border-line-strong",
                    tone ? cellTone[tone] : "bg-panel text-text hover:bg-raised",
                  )}
                >
                  <span
                    className={cx(
                      "text-xs",
                      isToday ? "font-semibold text-accent-soft" : tone ? "text-text/70" : "text-muted",
                    )}
                  >
                    {dayNumber}
                  </span>
                  {total ? (
                    <span className="mt-auto">
                      <span className="-mx-1 block whitespace-nowrap text-[8.5px] font-extrabold leading-tight tracking-tight tabular-nums sm:mx-0 sm:text-[11px] lg:text-[13px]">
                        {formatUsd(total.sum).replace("$", "")}
                      </span>
                      {outcome ? (
                        <span className="block text-[10px] font-semibold leading-tight text-text/70 md:text-xs">
                          {outcomeSummary(outcome)}
                        </span>
                      ) : null}
                    </span>
                  ) : null}
                </Link>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
