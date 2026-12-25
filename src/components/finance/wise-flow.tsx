import { cx } from "@/components/ui";
import { StatTile } from "@/components/charts/widgets";
import { formatEuro } from "@/lib/finance/logic";
import { formatSignedEuro, monthLabel, totalsOf } from "@/lib/ledger/logic";
import { wiseToAuto } from "@/lib/finance/auto";
import { inRange, type periodRange } from "@/lib/period";
import { WISE_HISTORY_START, flowByMonth } from "@/lib/wise/rules";
import type { WiseResult } from "@/lib/wise/client";
import { AutoItemRow } from "./auto-ledger";

const tone = (cents: number) => (cents > 0 ? "text-ok" : cents < 0 ? "text-bad-text" : "text-text");

/** Wat er echt in en uit ging volgens Wise: totalen van de periode, de transacties erachter en per maand. */
export function WiseFlow({
  wise,
  range,
  phrase,
  thisMonth,
}: {
  wise: WiseResult;
  range: ReturnType<typeof periodRange>;
  phrase: string;
  thisMonth: string;
}) {
  const tx = wise.state === "ok" ? wise.data.transactions : null;
  if (!tx?.ok) {
    // Nooit de cijfers van de boekhouding tonen alsof ze van Wise komen.
    const detail = wise.state !== "ok" ? wise.detail : (tx?.detail ?? "Geen transacties ontvangen");
    return (
      <p role="alert" className="mb-6 rounded-xl border border-bad/40 bg-panel px-4 py-4 text-sm">
        Je Wise-transacties konden niet geladen worden: {detail}. Daarom staan er nu geen bedragen voor in en uit.
      </p>
    );
  }

  const items = wiseToAuto(tx.data);
  const inPeriod = items.filter((i) => inRange(i.date, range));
  const totals = totalsOf(inPeriod.flatMap((i) => (i.eurCents === null ? [] : [{ amount_cents: i.eurCents }])));
  const unknown = inPeriod.filter((i) => i.eurCents === null).length;
  const months = flowByMonth(
    items.map((i) => ({ date: i.date, cents: i.eurCents })),
    WISE_HISTORY_START.slice(0, 7),
    thisMonth,
  ).reverse();

  return (
    <>
      <div className="mb-2 grid gap-3 sm:grid-cols-3 [&>*]:min-w-0">
        <StatTile label={`Binnengekomen ${phrase}`} value={formatEuro(totals.income)} tone={totals.income > 0 ? "ok" : "default"} />
        <StatTile label={`Uitgegeven ${phrase}`} value={formatEuro(Math.abs(totals.expenses))} />
        <StatTile hero label={`Overgehouden ${phrase}`} value={formatSignedEuro(totals.net)} tone={totals.net > 0 ? "ok" : totals.net < 0 ? "bad" : "default"} />
      </div>
      <p className="mb-4 text-sm text-muted">
        Rechtstreeks uit Wise, sinds 1 september 2026. Verschuivingen tussen je eigen Wise-rekeningen en potjes tellen niet
        mee. Andere valuta zijn omgerekend aan de koers van nu.
        {unknown > 0 ? ` ${unknown} regel(s) zonder koers tellen niet mee.` : ""}
        {tx.truncated ? " Let op: niet alle oudere transacties zijn opgehaald." : ""}
      </p>

      <details className="mb-6 card rounded-2xl border border-line bg-panel px-4 py-3">
        <summary className="cursor-pointer text-sm font-semibold">
          Toon de {inPeriod.length} transacties achter deze bedragen
        </summary>
        {inPeriod.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Geen transacties in deze periode.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {inPeriod.map((i) => (
              <AutoItemRow key={i.id} item={i} compact />
            ))}
          </ul>
        )}
      </details>

      <h3 className="mb-2 font-display text-[16px] font-bold">Per maand</h3>
      <div className="mb-8 overflow-x-auto card rounded-2xl border border-line bg-panel">
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="border-b border-line text-left text-xs text-muted">
              <th className="px-3 py-2 font-medium">Maand</th>
              <th className="px-3 py-2 text-right font-medium">Binnen</th>
              <th className="px-3 py-2 text-right font-medium">Uit</th>
              <th className="px-3 py-2 text-right font-medium">Over</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {months.map((m) => (
              <tr key={m.month}>
                <td className="px-3 py-2 capitalize">{monthLabel(m.month)}</td>
                <td className="px-3 py-2 text-right">{formatEuro(m.income)}</td>
                <td className="px-3 py-2 text-right">{formatEuro(Math.abs(m.expenses))}</td>
                <td className={cx("px-3 py-2 text-right font-semibold", tone(m.net))}>{formatSignedEuro(m.net)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
