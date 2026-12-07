import { cx } from "@/components/ui";
import { formatEuro } from "@/lib/finance/logic";
import { formatSignedEuro, monthLabel } from "@/lib/ledger/logic";
import { WISE_HISTORY_START, flowByMonth, type MonthFlow } from "@/lib/wise/rules";
import { compareByMonth, diffIsOk, type AutoItem } from "@/lib/finance/auto";
import { AutoItemRow } from "./auto-ledger";

function tone(cents: number) {
  return cents > 0 ? "text-ok" : cents < 0 ? "text-bad-text" : "text-faint";
}

function Line({ label, flow }: { label: string; flow: MonthFlow | undefined }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm tabular-nums">
      <span className="text-muted">{label}</span>
      {!flow || flow.count === 0 ? (
        <span className="text-faint">—</span>
      ) : (
        <span>
          <span className="text-ok">+{formatEuro(flow.income)}</span>
          <span className="mx-1.5 text-faint">·</span>
          <span className="text-bad-text">−{formatEuro(Math.abs(flow.expenses))}</span>
        </span>
      )}
    </div>
  );
}

/**
 * Inkomsten en uitgaven per maand sinds WISE_HISTORY_START. Het maandnetto komt uit de automatische
 * bronnen (Wise + crypto); je eigen Boekhouding-regels staan ernaast als controle.
 */
export function MoneyFlow({
  auto,
  notes,
  manual,
  thisMonth,
}: {
  auto: AutoItem[];
  /** Meldingen over bronnen die niet (volledig) geladen zijn. */
  notes: string[];
  manual: { date: string; cents: number }[];
  thisMonth: string;
}) {
  const from = WISE_HISTORY_START.slice(0, 7);
  const byOrigin = (o: AutoItem["origin"]) =>
    flowByMonth(
      auto.filter((a) => a.origin === o).map((a) => ({ date: a.date, cents: a.eurCents })),
      from,
      thisMonth,
    );
  const wise = byOrigin("wise");
  const crypto = byOrigin("crypto");
  const rows = compareByMonth(auto, manual, from, thisMonth);
  const allNet = rows.reduce((s, r) => s + r.autoNet, 0);
  const unknown = auto.filter((a) => a.eurCents === null).length;

  return (
    <>
      {notes.map((n) => (
        <p key={n} role="status" className="mb-2 text-sm text-muted">
          {n}
        </p>
      ))}
      <p className="mb-3 text-sm text-muted">
        Netto sinds 1 september (Wise + crypto):{" "}
        <span className={cx("font-semibold tabular-nums", tone(allNet))}>{formatSignedEuro(allNet)}</span>
      </p>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((r) => {
          const tx = auto.filter((a) => a.date.slice(0, 7) === r.month);
          const ok = diffIsOk(r);
          return (
            <li key={r.month} className="min-w-0 card rounded-2xl border border-line bg-panel p-4">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-[15px] font-bold capitalize">{monthLabel(r.month)}</h3>
                <span className={cx("font-semibold tabular-nums", tone(r.autoNet))}>{formatSignedEuro(r.autoNet)}</span>
              </div>
              <div className="space-y-1">
                <Line label="Wise" flow={wise.find((m) => m.month === r.month)} />
                <Line label="Crypto" flow={crypto.find((m) => m.month === r.month)} />
              </div>
              <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-2 border-t border-line pt-2 text-sm tabular-nums">
                <span className="text-muted">Zelf ingegeven</span>
                <span>
                  {r.manualCount === 0 ? (
                    <span className="text-faint">—</span>
                  ) : (
                    <span className={tone(r.manualNet)}>{formatSignedEuro(r.manualNet)}</span>
                  )}
                  {r.manualCount > 0 || r.autoCount > 0 ? (
                    <span className={cx("ml-2 text-xs", ok ? "text-ok" : "text-bad-text")}>
                      {ok ? "✓ klopt" : `verschil ${formatSignedEuro(r.diff)}`}
                    </span>
                  ) : null}
                </span>
              </div>
              {tx.length > 0 ? (
                <details className="mt-2 border-t border-line pt-1">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm text-muted hover:text-text [&::-webkit-details-marker]:hidden">
                    {tx.length} automatische {tx.length === 1 ? "regel" : "regels"} bekijken
                  </summary>
                  <ul className="max-h-80 divide-y divide-line overflow-y-auto">
                    {tx.map((t) => (
                      <AutoItemRow key={t.id} item={t} compact />
                    ))}
                  </ul>
                </details>
              ) : null}
            </li>
          );
        })}
      </ul>

      {unknown > 0 ? (
        <p className="mt-3 text-xs text-faint">
          {unknown} {unknown === 1 ? "regel" : "regels"} zonder koers tellen niet mee in de totalen.
        </p>
      ) : null}
    </>
  );
}
