import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { loadTradingPayouts } from "@/lib/trading/payout-data";
import { firmOf, formatDollar, payoutStats } from "@/lib/trading/payouts";
import { loadBtcPrices } from "@/lib/finance/btc-price";
import { usdToEurRate } from "@/lib/finance/rules";
import { formatEuro } from "@/lib/finance/logic";
import { PERIOD_PHRASE, inRange, parsePeriod, periodBuckets, periodRange, sumByBucket } from "@/lib/period";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { TradingTabs } from "@/components/trading/trading-tabs";
import { PeriodFilter } from "@/components/period-filter";
import { BarList, Panel, StatTile } from "@/components/charts/widgets";
import { BarChart } from "@/components/charts/bar-chart";
import { IconCoins, IconTrend } from "@/components/icons";
import { PayoutRow, TradingPayoutForm } from "@/components/trading/payout-forms";

export const metadata: Metadata = { title: "Payouts" };

export default async function TradingPayoutsPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireFeature("trading");
  const period = parsePeriod((await searchParams).periode);
  const today = todayISO();
  const [result, prices] = await Promise.all([loadTradingPayouts(), loadBtcPrices()]);
  const rate = usdToEurRate(prices);

  return (
    <>
      <PageHeader eyebrow="Verdienen" title="Trading">
        Je propfirm-payouts in dollar. Elke payout komt automatisch als inkomst in de Boekhouding.
      </PageHeader>
      <TradingTabs active="payouts" />

      <Panel title="Payout toevoegen" eyebrow="Nieuw" className="mb-6">
        <TradingPayoutForm today={today} rate={rate} />
      </Panel>

      <PeriodFilter path="/trading/payouts" active={period} />

      {!result.ok ? (
        <LoadError what="Je payouts" />
      ) : (
        (() => {
          const range = periodRange(period, today);
          const all = result.data;
          const shown = all.filter((p) => inRange(p.entry_date, range));
          const stats = payoutStats(shown, today);
          const total = payoutStats(all, today);
          const buckets = periodBuckets(period, today, all.at(-1)?.entry_date);
          const series = sumByBucket(shown, buckets, (p) => p.entry_date, (p) => p.amount_usd_cents ?? 0);
          const byFirm = new Map<string, number>();
          for (const p of shown) byFirm.set(firmOf(p.description), (byFirm.get(firmOf(p.description)) ?? 0) + (p.amount_usd_cents ?? 0));
          const firms = [...byFirm.entries()].sort((a, b) => b[1] - a[1]);
          const bars = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatTile hero label={`Payouts ${PERIOD_PHRASE[period]}`} value={formatDollar(stats.usdTotal)} tone={stats.usdTotal > 0 ? "ok" : "default"} icon={<IconCoins width={18} height={18} />} sub={`${formatEuro(stats.eurTotal)} ontvangen`} />
                <StatTile label="Aantal payouts" value={String(stats.count)} icon={<IconTrend width={18} height={18} />} sub={stats.count > 0 ? `gem. ${formatDollar(Math.round(stats.usdTotal / stats.count))}` : "nog geen"} />
                <StatTile label="Grootste payout" value={stats.largestUsd ? formatDollar(stats.largestUsd) : "—"} sub={PERIOD_PHRASE[period]} />
                <StatTile label="Alle payouts ooit" value={formatDollar(total.usdTotal)} sub={`${total.count} payouts · ${formatEuro(total.eurTotal)}`} />
              </div>

              {all.length > 0 ? (
                <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
                  <Panel title="Payouts in dollar" eyebrow={PERIOD_PHRASE[period]}>
                    <BarChart
                      label={`Payouts in dollar, ${PERIOD_PHRASE[period]}`}
                      kind="usd"
                      data={buckets.map((b, i) => ({ label: b.label, long: b.label, value: series[i] }))}
                    />
                  </Panel>
                  <Panel title="Per propfirm" eyebrow={PERIOD_PHRASE[period]}>
                    {firms.length === 0 ? (
                      <p className="py-8 text-center text-sm text-muted">Geen payouts in deze periode.</p>
                    ) : (
                      <BarList
                        items={firms.slice(0, 5).map(([firm, usd], i) => ({
                          key: firm,
                          label: firm,
                          value: usd,
                          display: formatDollar(usd),
                          bar: bars[i],
                        }))}
                      />
                    )}
                  </Panel>
                </div>
              ) : null}

              <Panel title="Alle payouts" eyebrow={PERIOD_PHRASE[period]}>
                {shown.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">
                    {all.length === 0 ? "Nog geen payouts. Voeg je eerste hierboven toe." : "Geen payouts in deze periode."}
                  </p>
                ) : (
                  <ul>
                    {shown.map((p) => (
                      <PayoutRow key={p.id} payout={p} />
                    ))}
                  </ul>
                )}
              </Panel>
            </div>
          );
        })()
      )}
    </>
  );
}
