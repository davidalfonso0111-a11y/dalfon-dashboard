import type { Metadata } from "next";
import Link from "next/link";
import { requireFeature } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { loadLedger } from "@/lib/ledger/data";
import { SOURCES, SOURCE_LABEL, formatSignedEuro, monthLabel } from "@/lib/ledger/logic";
import { loadHoldings } from "@/lib/finance/data";
import { loadBtcPriceEur } from "@/lib/finance/btc-price";
import { formatBtc, formatEuro, monthsBySource, netWorth, totalsBySource } from "@/lib/finance/logic";
import { PageHeader, cx } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { AddHoldingForm } from "@/components/finance/add-holding-form";
import { HoldingRow } from "@/components/finance/holding-row";

export const metadata: Metadata = { title: "Financiën" };

function tone(cents: number) {
  return cents > 0 ? "text-ok" : cents < 0 ? "text-bad-text" : "text-text";
}

function Tile({ label, value, sub, big }: { label: string; value: string; sub?: string; big?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-panel p-4">
      <p className="text-sm text-muted">{label}</p>
      <p className={cx("mt-1 font-semibold tabular-nums", big ? "text-3xl" : "text-2xl")}>{value}</p>
      {sub ? <p className="mt-0.5 text-xs text-faint">{sub}</p> : null}
    </div>
  );
}

export default async function FinancePage() {
  await requireFeature("accounting");
  const [ledger, holdings, btcPrice] = await Promise.all([loadLedger(), loadHoldings(), loadBtcPriceEur()]);
  const currentMonth = todayISO().slice(0, 7);
  const currentYear = currentMonth.slice(0, 4);

  return (
    <>
      <PageHeader title="Financiën">
        Je vermogen (rekeningen en bitcoin) en wat je verdient per bron: trading, AI, clipping en projecten.
      </PageHeader>

      <section aria-labelledby="vermogen-titel" className="mb-10">
        <h2 id="vermogen-titel" className="mb-3 text-lg font-semibold">
          Vermogen
        </h2>
        {!holdings.ok ? (
          <LoadError what="Je bezittingen" />
        ) : (
          (() => {
            const worth = netWorth(holdings.data, btcPrice);
            return (
              <>
                <div className="mb-4 grid gap-3 sm:grid-cols-3 [&>*]:min-w-0">
                  <Tile
                    big
                    label="Totaal vermogen"
                    value={worth.totalCents === null ? "—" : formatEuro(worth.totalCents)}
                    sub={worth.totalCents === null ? "BTC-koers niet beschikbaar" : undefined}
                  />
                  <Tile label="Op rekeningen" value={formatEuro(worth.cashCents)} />
                  <Tile
                    label="Bitcoin"
                    value={worth.btcCents === null ? formatBtc(worth.btcSats) : formatEuro(worth.btcCents)}
                    sub={
                      btcPrice === null
                        ? "Koers niet beschikbaar"
                        : `${formatBtc(worth.btcSats)} · 1 BTC = ${formatEuro(Math.round(btcPrice * 100))}`
                    }
                  />
                </div>
                {holdings.data.length > 0 ? (
                  <ul className="mb-4 divide-y divide-line rounded-2xl border border-line bg-panel px-3 py-1">
                    {holdings.data.map((h) => (
                      <HoldingRow key={h.id} holding={h} btcPriceEur={btcPrice} />
                    ))}
                  </ul>
                ) : (
                  <p className="mb-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted">
                    Nog niets ingevuld. Voeg je rekening (bv. Wise) en je bitcoin toe.
                  </p>
                )}
                <AddHoldingForm />
              </>
            );
          })()
        )}
      </section>

      <section aria-labelledby="bron-titel" className="mb-10">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="bron-titel" className="text-lg font-semibold">
            Verdiensten per bron
          </h2>
          <Link href="/boekhouding" className="text-sm text-accent hover:underline">
            Regel toevoegen in Boekhouding
          </Link>
        </div>
        {!ledger.ok ? (
          <LoadError what="Je boekhouding" />
        ) : (
          (() => {
            const month = totalsBySource(ledger.data, currentMonth, currentMonth);
            const year = totalsBySource(ledger.data, `${currentYear}-01`, `${currentYear}-12`);
            const all = totalsBySource(ledger.data);
            const sum = (list: typeof all) => list.reduce((s, x) => s + x.net, 0);
            const maxYear = Math.max(1, ...year.map((y) => Math.abs(y.net)));
            const months = monthsBySource(ledger.data, currentMonth, 12);
            return (
              <>
                <div className="mb-4 grid gap-3 sm:grid-cols-3 [&>*]:min-w-0">
                  <Tile label={`Netto ${monthLabel(currentMonth)}`} value={formatSignedEuro(sum(month))} />
                  <Tile label={`Netto ${currentYear}`} value={formatSignedEuro(sum(year))} />
                  <Tile label="Netto sinds het begin" value={formatSignedEuro(sum(all))} />
                </div>

                <ul className="mb-6 space-y-3 rounded-2xl border border-line bg-panel p-4">
                  {SOURCES.map((s, i) => (
                    <li key={s}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="text-[15px] font-medium">{SOURCE_LABEL[s]}</span>
                        <span className="text-sm text-muted">
                          deze maand{" "}
                          <span className={cx("font-semibold tabular-nums", tone(month[i].net))}>
                            {formatSignedEuro(month[i].net)}
                          </span>
                          <span className="mx-2 text-faint">·</span>
                          {currentYear}{" "}
                          <span className={cx("font-semibold tabular-nums", tone(year[i].net))}>
                            {formatSignedEuro(year[i].net)}
                          </span>
                        </span>
                      </div>
                      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden="true">
                        <div
                          className={cx("h-full rounded-full", year[i].net >= 0 ? "bg-ok" : "bg-line-strong")}
                          style={{ width: `${Math.round((Math.abs(year[i].net) / maxYear) * 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>

                <h3 className="mb-2 text-[16px] font-semibold">Laatste 12 maanden (netto)</h3>
                <div className="overflow-x-auto rounded-2xl border border-line bg-panel">
                  <table className="w-full min-w-[560px] text-sm tabular-nums">
                    <thead>
                      <tr className="border-b border-line text-left text-xs text-muted">
                        <th className="px-3 py-2 font-medium">Maand</th>
                        {SOURCES.map((s) => (
                          <th key={s} className="px-3 py-2 text-right font-medium">
                            {SOURCE_LABEL[s]}
                          </th>
                        ))}
                        <th className="px-3 py-2 text-right font-medium">Totaal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                      {[...months].reverse().map((m) => (
                        <tr key={m.month}>
                          <td className="px-3 py-2 capitalize">{monthLabel(m.month)}</td>
                          {SOURCES.map((s) => (
                            <td key={s} className={cx("px-3 py-2 text-right", m.net[s] === 0 ? "text-faint" : tone(m.net[s]))}>
                              {m.net[s] === 0 ? "—" : formatSignedEuro(m.net[s])}
                            </td>
                          ))}
                          <td className={cx("px-3 py-2 text-right font-semibold", tone(m.total))}>
                            {formatSignedEuro(m.total)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            );
          })()
        )}
      </section>
    </>
  );
}
