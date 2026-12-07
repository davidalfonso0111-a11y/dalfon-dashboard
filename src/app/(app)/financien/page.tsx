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
import { PeriodFilter } from "@/components/period-filter";
import { PERIOD_PHRASE, inRange, parsePeriod, periodRange } from "@/lib/period";
import { Panel, StatTile } from "@/components/charts/widgets";
import { StackedBarChart } from "@/components/charts/stacked-bar-chart";

const SOURCE_COLORS = [
  { fill: "fill-chart-1", dot: "bg-chart-1" },
  { fill: "fill-chart-2", dot: "bg-chart-2" },
  { fill: "fill-chart-3", dot: "bg-chart-3" },
  { fill: "fill-chart-4", dot: "bg-chart-4" },
  { fill: "fill-chart-5", dot: "bg-chart-5" },
] as const;
import { LoadError } from "@/components/load-error";
import { AddHoldingForm } from "@/components/finance/add-holding-form";
import { HoldingRow } from "@/components/finance/holding-row";
import { WisePanel } from "@/components/finance/wise-panel";
import { MoneyFlow } from "@/components/finance/money-flow";
import { loadWiseAccount } from "@/lib/wise/client";
import { loadCryptoChanges } from "@/lib/finance/crypto-data";
import { buildAuto } from "@/lib/finance/auto-data";
import { diffIsOk } from "@/lib/finance/auto";
import { WISE_HISTORY_START } from "@/lib/wise/rules";
import { loadBtcWallet } from "@/lib/btcwallet/client";
import { BtcWalletPanel } from "@/components/finance/btc-wallet-panel";

export const metadata: Metadata = { title: "Financiën" };

function tone(cents: number) {
  return cents > 0 ? "text-ok" : cents < 0 ? "text-bad-text" : "text-text";
}

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireFeature("accounting");
  const period = parsePeriod((await searchParams).periode);
  const [ledger, holdings, btcPrice, wise, crypto, wallet] = await Promise.all([
    loadLedger(),
    loadHoldings(),
    loadBtcPriceEur(),
    loadWiseAccount({ withTransactions: true }),
    loadCryptoChanges(),
    loadBtcWallet(),
  ]);
  const auto = buildAuto(wise, crypto, btcPrice, wallet);
  const currentMonth = todayISO().slice(0, 7);
  const currentYear = currentMonth.slice(0, 4);

  return (
    <>
      <PageHeader eyebrow="Verdienen" title="Financiën">
        Je vermogen (rekeningen, spaarrekeningen en bitcoin) en wat je verdient per bron: trading, AI, clipping en projecten.
      </PageHeader>

      <section aria-labelledby="vermogen-titel" className="mb-10">
        <h2 id="vermogen-titel" className="mb-3 font-display text-lg font-bold">
          Vermogen
        </h2>
        {!holdings.ok ? (
          <LoadError what="Je bezittingen" />
        ) : (
          (() => {
            const worth = netWorth(
              holdings.data,
              btcPrice,
              wise.state === "ok" ? wise.data.totals : null,
              wallet.state === "ok" ? wallet.data.sats : 0,
            );
            const savings = holdings.data.filter((h) => h.kind === "savings");
            const others = holdings.data.filter((h) => h.kind !== "savings");
            return (
              <>
                <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-6 [&>*]:min-w-0">
                  <StatTile
                    hero
                    className="col-span-2 lg:col-span-1"
                    label="Totaal vermogen"
                    value={worth.totalCents === null ? "—" : formatEuro(worth.totalCents)}
                    sub={
                      worth.totalCents === null
                        ? "BTC-koers niet beschikbaar"
                        : worth.wiseCents !== null
                          ? "Wise live + rekeningen + sparen + BTC"
                          : "rekeningen + sparen + BTC"
                    }
                  />
                  <StatTile
                    label="Wise"
                    value={worth.wiseCents === null ? "—" : formatEuro(worth.wiseCents)}
                    sub={worth.wiseCents !== null ? "live saldo, rekeningen + potjes" : wise.state === "error" ? "kon niet laden" : "nog niet gekoppeld"}
                  />
                  <StatTile
                    label="Op rekeningen"
                    value={formatEuro(worth.cashCents)}
                    sub={
                      worth.wiseCents !== null
                        ? "incl. Wise live"
                        : wise.state === "error"
                          ? "Wise kon niet laden"
                          : "Wise nog niet gekoppeld"
                    }
                  />
                  <StatTile
                    label="Spaarrekeningen"
                    value={formatEuro(worth.savingsCents)}
                    sub={savings.length === 0 ? "nog geen" : `${savings.length} ${savings.length === 1 ? "rekening" : "rekeningen"}`}
                  />
                  <StatTile
                    label="Bitcoin"
                    value={worth.btcCents === null ? formatBtc(worth.btcSats) : formatEuro(worth.btcCents)}
                    sub={
                      btcPrice === null
                        ? "Koers niet beschikbaar"
                        : `${formatBtc(worth.btcSats)} · 1 BTC = ${formatEuro(Math.round(btcPrice * 100))}`
                    }
                  />
                  {(() => {
                    // Boekhouding = controle: telt NIET mee in het vermogen (wens David).
                    if (!ledger.ok) {
                      return <StatTile className="col-span-2 lg:col-span-1" label="Boekhouding (controle)" href="/boekhouding" value="—" sub="kon niet laden" />;
                    }
                    const ledgerTotal = ledger.data.reduce((s, e) => s + e.amount_cents, 0);
                    const manualSince = ledger.data
                      .filter((e) => e.entry_date >= WISE_HISTORY_START)
                      .reduce((s, e) => s + e.amount_cents, 0);
                    const autoSince = auto.items.reduce((s, a) => s + (a.eurCents ?? 0), 0);
                    const diff = manualSince - autoSince;
                    const ok = diffIsOk({ diff, autoNet: autoSince });
                    return (
                      <StatTile
                        className="col-span-2 lg:col-span-1"
                        label="Boekhouding (controle)"
                        href="/boekhouding"
                        value={formatSignedEuro(ledgerTotal)}
                        tone={ledgerTotal > 0 ? "ok" : ledgerTotal < 0 ? "bad" : "default"}
                        sub={
                          <>
                            telt niet mee ·{" "}
                            <span className={ok ? "text-ok" : "text-bad-text"}>
                              {ok ? "✓ klopt met Wise + crypto" : `verschil ${formatSignedEuro(diff)} sinds 1/9`}
                            </span>
                          </>
                        }
                      />
                    );
                  })()}
                </div>
                <WisePanel wise={wise} />
                <BtcWalletPanel wallet={wallet} btcPriceEur={btcPrice} />
                <Panel title="Spaarrekeningen" eyebrow="Sparen" className="mb-4">
                  {savings.length > 0 ? (
                    <>
                      <ul className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {savings.map((h) => (
                          <li key={h.id} className="rounded-xl border border-line bg-raised/60 p-4">
                            <p className="truncate text-sm text-muted">{h.name}</p>
                            <p className="mt-1 font-display text-[22px] font-bold tabular-nums">{formatEuro(h.amount_cents ?? 0)}</p>
                            {worth.totalCents ? (
                              <p className="mt-0.5 text-xs text-faint">
                                {Math.round(((h.amount_cents ?? 0) / Math.max(1, worth.totalCents)) * 100)}% van je vermogen
                              </p>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                      <details className="mb-4 rounded-xl border border-line">
                        <summary className="flex min-h-11 cursor-pointer list-none items-center px-4 text-sm text-muted hover:text-text [&::-webkit-details-marker]:hidden">
                          Saldo bijwerken of verwijderen
                        </summary>
                        <ul className="divide-y divide-line border-t border-line px-3 py-1">
                          {savings.map((h) => (
                            <HoldingRow key={h.id} holding={h} btcPriceEur={btcPrice} />
                          ))}
                        </ul>
                      </details>
                    </>
                  ) : (
                    <p className="mb-4 rounded-xl border border-dashed border-line px-4 py-5 text-center text-sm text-muted">
                      Nog geen spaarrekening. Voeg er hieronder een toe, bv. Wise Interest of je spaarboekje.
                    </p>
                  )}
                  <AddHoldingForm kind="savings" title="Spaarrekening toevoegen" idPrefix="new-savings" />
                </Panel>
                {others.length > 0 ? (
                  <ul className="mb-4 divide-y divide-line card rounded-2xl border border-line bg-panel px-3 py-1">
                    {others.map((h) => (
                      <HoldingRow key={h.id} holding={h} btcPriceEur={btcPrice} />
                    ))}
                  </ul>
                ) : (
                  <p className="mb-4 rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted">
                    {wise.state === "ok" ? "Wise staat hierboven live. Voeg hier je andere rekeningen en je bitcoin toe." : "Nog niets ingevuld. Voeg je rekening en je bitcoin toe."}
                  </p>
                )}
                <AddHoldingForm />
              </>
            );
          })()
        )}
      </section>

      <section aria-labelledby="stroom-titel" className="mb-10">
        <h2 id="stroom-titel" className="mb-3 font-display text-lg font-bold">
          Inkomsten en uitgaven per maand
        </h2>
        <MoneyFlow
          auto={auto.items}
          notes={auto.notes}
          manual={ledger.ok ? ledger.data.map((e) => ({ date: e.entry_date, cents: e.amount_cents })) : []}
          thisMonth={currentMonth}
        />
      </section>

      <section aria-labelledby="bron-titel" className="mb-10">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="bron-titel" className="font-display text-lg font-bold">
            Verdiensten per bron
          </h2>
          <Link href="/boekhouding" className="text-sm text-accent-soft hover:underline">
            Regel toevoegen in Boekhouding
          </Link>
        </div>
        {!ledger.ok ? (
          <LoadError what="Je boekhouding" />
        ) : (
          (() => {
            const range = periodRange(period, todayISO());
            const month = totalsBySource(ledger.data.filter((e) => inRange(e.entry_date, range)));
            const year = totalsBySource(ledger.data, `${currentYear}-01`, `${currentYear}-12`);
            const all = totalsBySource(ledger.data);
            const sum = (list: typeof all) => list.reduce((s, x) => s + x.net, 0);
            const maxYear = Math.max(1, ...year.map((y) => Math.abs(y.net)));
            const months = monthsBySource(ledger.data, currentMonth, 12);
            return (
              <>
                <PeriodFilter path="/financien" active={period} />
                <div className="mb-4 grid gap-3 sm:grid-cols-3 [&>*]:min-w-0">
                  <StatTile hero label={`Netto ${PERIOD_PHRASE[period]}`} value={formatSignedEuro(sum(month))} tone={sum(month) > 0 ? "ok" : sum(month) < 0 ? "bad" : "default"} />
                  <StatTile label={`Netto ${currentYear}`} value={formatSignedEuro(sum(year))} />
                  <StatTile label="Netto sinds het begin" value={formatSignedEuro(sum(all))} />
                </div>

                <Panel title="Inkomsten per maand" eyebrow="Per bron, laatste 12 maanden" className="mb-6">
                  <StackedBarChart
                    label="Inkomsten per maand per bron"
                    kind="eur"
                    series={SOURCES.map((s, i) => ({ key: s, label: SOURCE_LABEL[s], ...SOURCE_COLORS[i] }))}
                    rows={monthsBySource(
                      ledger.data.filter((e) => e.amount_cents > 0),
                      currentMonth,
                      12,
                    ).map((m) => ({ label: monthLabel(m.month).slice(0, 3), long: monthLabel(m.month), values: m.net }))}
                  />
                </Panel>

                <ul className="mb-6 space-y-3 card rounded-2xl border border-line bg-panel p-4" aria-label="Netto per bron">
                  {SOURCES.map((s, i) => (
                    <li key={s}>
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                        <span className="flex items-center gap-2 text-[15px] font-medium">
                          <span className={cx("h-2.5 w-2.5 rounded-sm", SOURCE_COLORS[i].dot)} aria-hidden="true" />
                          {SOURCE_LABEL[s]}
                        </span>
                        <span className="text-sm text-muted">
                          {PERIOD_PHRASE[period]}{" "}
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
                          className={cx("h-full rounded-full", year[i].net >= 0 ? SOURCE_COLORS[i].dot : "bg-line-strong")}
                          style={{ width: `${Math.round((Math.abs(year[i].net) / maxYear) * 100)}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>

                <h3 className="mb-2 font-display text-[16px] font-bold">Laatste 12 maanden (netto)</h3>
                <div className="overflow-x-auto card rounded-2xl border border-line bg-panel">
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
                          <td className="whitespace-nowrap px-3 py-2 capitalize">{monthLabel(m.month)}</td>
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
