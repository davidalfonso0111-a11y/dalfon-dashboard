import { cx } from "@/components/ui";
import { formatEuro } from "@/lib/finance/logic";
import { formatSignedEuro, monthLabel } from "@/lib/ledger/logic";
import { formatMoney } from "@/lib/wise/rules";
import type { WiseResult } from "@/lib/wise/client";

const dayFmt = new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", timeZone: "UTC" });

function tone(cents: number) {
  return cents > 0 ? "text-ok" : cents < 0 ? "text-bad-text" : "text-text";
}

/**
 * Wise-transacties in de Boekhouding: automatisch, alleen lezen, apart van je eigen regels.
 * Ze tellen NIET mee in het boekhoudtotaal (en dus niet dubbel in je vermogen): ze zitten al in je Wise-saldo.
 */
export function WiseLedger({ wise, inPeriod }: { wise: WiseResult; inPeriod: (date: string) => boolean }) {
  if (wise.state === "off") return null;
  return (
    <section aria-labelledby="wise-regels-titel" className="mt-10">
      <h2 id="wise-regels-titel" className="mb-1 text-lg font-semibold">
        Van Wise (automatisch)
      </h2>
      <p className="mb-3 text-sm text-muted">
        Al je Wise-inkomsten en -uitgaven sinds 1 september, rechtstreeks uit Wise. Ze tellen niet mee in de totalen
        hierboven: dat geld zit al in je Wise-saldo, zo telt niets dubbel.
      </p>
      {wise.state === "error" || !wise.data.transactions?.ok ? (
        <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 px-4 py-4 text-sm text-bad-text">
          Wise-transacties laden lukte niet:{" "}
          {wise.state === "error" ? wise.detail : wise.data.transactions && !wise.data.transactions.ok ? wise.data.transactions.detail : "onbekend"}
        </p>
      ) : (
        (() => {
          const list = wise.data.transactions.data.filter((t) => inPeriod(t.date));
          if (list.length === 0) {
            return (
              <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
                Geen Wise-transacties in deze periode.
              </p>
            );
          }
          const months = [...new Set(list.map((t) => t.date.slice(0, 7)))].sort().reverse();
          return (
            <div className="space-y-4">
              {months.map((month) => {
                const tx = list.filter((t) => t.date.slice(0, 7) === month);
                const income = tx.reduce((s, t) => s + Math.max(0, t.eurCents ?? 0), 0);
                const expenses = tx.reduce((s, t) => s + Math.min(0, t.eurCents ?? 0), 0);
                return (
                  <article key={month} className="rounded-2xl border border-line bg-panel p-4">
                    <header className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
                      <h3 className="text-[16px] font-semibold capitalize">
                        {monthLabel(month)} <span className="ml-1 rounded bg-raised px-1.5 py-0.5 text-[11px] font-medium text-muted">Wise</span>
                      </h3>
                      <p className="text-sm tabular-nums text-muted">
                        <span className="text-ok">+{formatEuro(income)}</span>
                        <span className="mx-1.5 text-faint">·</span>
                        <span className="text-bad-text">−{formatEuro(Math.abs(expenses))}</span>
                        <span className="mx-1.5 text-faint">·</span>
                        <span className={cx("font-semibold", tone(income + expenses))}>{formatSignedEuro(income + expenses)}</span>
                      </p>
                    </header>
                    <ul className="divide-y divide-line">
                      {tx.map((t) => (
                        <li key={t.id} className="flex items-baseline justify-between gap-3 py-2.5">
                          <span className="min-w-0">
                            <span className="block truncate text-[15px]">{t.title}</span>
                            <span className="text-xs text-faint">{dayFmt.format(new Date(`${t.date}T00:00:00Z`))}</span>
                          </span>
                          <span className={cx("shrink-0 text-right text-[15px] font-semibold tabular-nums", tone(t.amount))}>
                            {t.amount > 0 ? "+" : "−"}
                            {formatMoney(Math.abs(t.amount), t.currency)}
                            {t.currency !== "EUR" && t.eurCents !== null ? (
                              <span className="block text-xs font-normal text-faint">≈ {formatEuro(Math.abs(t.eurCents))}</span>
                            ) : null}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          );
        })()
      )}
    </section>
  );
}
