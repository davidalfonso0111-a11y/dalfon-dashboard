import { cx } from "@/components/ui";
import { formatEuro } from "@/lib/finance/logic";
import { formatSignedEuro, monthLabel } from "@/lib/ledger/logic";
import { WISE_HISTORY_START, flowByMonth, formatMoney, type MonthFlow } from "@/lib/wise/rules";
import type { WiseTransactions } from "@/lib/wise/client";

const dayFmt = new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", timeZone: "UTC" });

function tone(cents: number) {
  return cents > 0 ? "text-ok" : cents < 0 ? "text-bad-text" : "text-faint";
}

function Line({ label, flow }: { label: string; flow: MonthFlow | undefined }) {
  if (!flow || flow.count === 0) {
    return (
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="text-muted">{label}</span>
        <span className="text-faint">—</span>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm tabular-nums">
      <span className="text-muted">{label}</span>
      <span>
        <span className="text-ok">+{formatEuro(flow.income)}</span>
        <span className="mx-1.5 text-faint">·</span>
        <span className="text-bad-text">−{formatEuro(Math.abs(flow.expenses))}</span>
      </span>
    </div>
  );
}

/**
 * Inkomsten en uitgaven per maand sinds WISE_HISTORY_START: Wise (uit Wise zelf) en Boekhouding
 * (wat je zelf invult) blijven aparte bronnen; de maand-netto telt ze samen.
 */
export function MoneyFlow({
  wise,
  ledger,
  thisMonth,
}: {
  /** null = Wise niet gekoppeld. */
  wise: WiseTransactions | null;
  ledger: { date: string; cents: number }[];
  thisMonth: string;
}) {
  const from = WISE_HISTORY_START.slice(0, 7);
  const wiseTx = wise?.ok ? wise.data : [];
  const wiseMonths = flowByMonth(
    wiseTx.map((t) => ({ date: t.date, cents: t.eurCents })),
    from,
    thisMonth,
  );
  const ledgerMonths = flowByMonth(ledger, from, thisMonth);
  const total = (list: MonthFlow[]) => list.reduce((s, m) => s + m.net, 0);
  const allNet = total(wiseMonths) + total(ledgerMonths);
  const unknown = wiseTx.filter((t) => t.eurCents === null).length;

  return (
    <>
      {wise === null ? (
        <p className="mb-3 text-sm text-muted">Wise is nog niet gekoppeld: hieronder staat alleen je boekhouding.</p>
      ) : !wise.ok ? (
        <p role="alert" className="mb-3 text-sm text-bad-text">
          Wise-transacties laden lukte niet: {wise.detail}
        </p>
      ) : null}

      <p className="mb-3 text-sm text-muted">
        Netto sinds 1 september:{" "}
        <span className={cx("font-semibold tabular-nums", tone(allNet))}>{formatSignedEuro(allNet)}</span>
      </p>

      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {[...wiseMonths].reverse().map((w) => {
          const l = ledgerMonths.find((m) => m.month === w.month);
          const net = w.net + (l?.net ?? 0);
          const tx = wiseTx.filter((t) => t.date.slice(0, 7) === w.month);
          return (
            <li key={w.month} className="min-w-0 rounded-xl border border-line bg-panel p-4">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <h3 className="font-display text-[15px] font-bold capitalize">{monthLabel(w.month)}</h3>
                <span className={cx("font-semibold tabular-nums", tone(net))}>{formatSignedEuro(net)}</span>
              </div>
              <div className="space-y-1">
                {wise !== null ? <Line label="Wise" flow={w} /> : null}
                <Line label="Boekhouding" flow={l} />
              </div>
              {tx.length > 0 ? (
                <details className="mt-3 border-t border-line pt-2">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm text-muted hover:text-text [&::-webkit-details-marker]:hidden">
                    {tx.length} Wise-{tx.length === 1 ? "transactie" : "transacties"} bekijken
                  </summary>
                  <ul className="max-h-80 divide-y divide-line overflow-y-auto text-sm">
                    {tx.map((t) => (
                      <li key={t.id} className="flex items-baseline justify-between gap-3 py-2">
                        <span className="min-w-0">
                          <span className="block truncate">{t.title}</span>
                          <span className="text-xs text-faint">{dayFmt.format(new Date(`${t.date}T00:00:00Z`))}</span>
                        </span>
                        <span className={cx("shrink-0 text-right tabular-nums", tone(t.amount))}>
                          {t.amount > 0 ? "+" : "−"}
                          {formatMoney(Math.abs(t.amount), t.currency)}
                          {t.currency !== "EUR" && t.eurCents !== null ? (
                            <span className="block text-xs text-faint">≈ {formatEuro(Math.abs(t.eurCents))}</span>
                          ) : null}
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </li>
          );
        })}
      </ul>

      {wise?.ok && wise.truncated ? (
        <p className="mt-3 text-xs text-faint">Je hebt erg veel Wise-transacties: alleen de eerste 2.000 zijn meegeteld.</p>
      ) : null}
      {unknown > 0 ? (
        <p className="mt-3 text-xs text-faint">
          {unknown} {unknown === 1 ? "transactie" : "transacties"} in een munt zonder koers tellen niet mee in de totalen.
        </p>
      ) : null}
    </>
  );
}
