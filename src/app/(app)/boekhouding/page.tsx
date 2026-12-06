import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { loadLedger } from "@/lib/ledger/data";
import {
  CATEGORY_LABEL,
  formatSignedEuro,
  groupByMonth,
  monthLabel,
  sinceLabel,
  totalsByCategory,
  totalsOf,
} from "@/lib/ledger/logic";
import { PageHeader, cx } from "@/components/ui";
import { PeriodFilter } from "@/components/period-filter";
import { PERIOD_PHRASE, inRange, parsePeriod, periodRange } from "@/lib/period";
import { LoadError } from "@/components/load-error";
import { AddEntryForm } from "@/components/ledger/add-entry-form";
import { EntryRow } from "@/components/ledger/entry-row";
import { AutoLedger, CompareTable } from "@/components/finance/auto-ledger";
import { loadWiseAccount } from "@/lib/wise/client";
import { loadCryptoChanges } from "@/lib/finance/crypto-data";
import { loadBtcPriceEur } from "@/lib/finance/btc-price";
import { buildAuto } from "@/lib/finance/auto-data";
import { loadBtcWallet } from "@/lib/btcwallet/client";
import { compareByMonth } from "@/lib/finance/auto";
import { WISE_HISTORY_START } from "@/lib/wise/rules";

export const metadata: Metadata = { title: "Boekhouding" };

function tone(cents: number) {
  return cents > 0 ? "text-ok" : cents < 0 ? "text-bad-text" : "text-text";
}

export default async function LedgerPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  await requireFeature("accounting");
  const period = parsePeriod((await searchParams).periode);
  const [result, wise, crypto, btcPrice, wallet] = await Promise.all([
    loadLedger(),
    loadWiseAccount({ withTransactions: true }),
    loadCryptoChanges(),
    loadBtcPriceEur(),
    loadBtcWallet(),
  ]);

  if (!result.ok) {
    return (
      <>
        <PageHeader eyebrow="Verdienen" title="Boekhouding">Je inkomsten en uitgaven per maand (trading, AI, clipping, projecten).</PageHeader>
        <LoadError what="Je boekhouding" />
      </>
    );
  }

  const all = result.data;
  const range = periodRange(period, todayISO());
  const entries = all.filter((e) => inRange(e.entry_date, range));
  const total = totalsOf(entries);
  // Maandtotalen en "totaal tot hier" blijven over alles berekend; de filter toont alleen de regels in de periode.
  const months = groupByMonth(all)
    .map((m) => ({ ...m, entries: m.entries.filter((e) => inRange(e.entry_date, range)) }))
    .filter((m) => m.entries.length > 0);
  const categories = totalsByCategory(entries);
  const since = period === "alles" ? sinceLabel(groupByMonth(all)) : PERIOD_PHRASE[period];
  const maxCategory = Math.max(1, ...categories.map((c) => Math.abs(c.net)));
  const auto = buildAuto(wise, crypto, btcPrice, wallet);
  const autoInPeriod = auto.items.filter((a) => inRange(a.date, range));
  const today = todayISO();
  // Vergelijken per maand: vanaf 1 september, of later als de gekozen periode later begint.
  const compareFrom = (range.from > WISE_HISTORY_START ? range.from : WISE_HISTORY_START).slice(0, 7);
  const compareRows = compareByMonth(
    auto.items,
    all.map((e) => ({ date: e.entry_date, cents: e.amount_cents })),
    compareFrom,
    today.slice(0, 7),
  );

  return (
    <>
      <PageHeader eyebrow="Verdienen" title="Boekhouding">
        Je logboek. Wise en crypto komen er automatisch in; zelf ingeven doe je om te controleren of alles klopt.
        De Boekhouding telt niet mee in je vermogen.
      </PageHeader>

      <PeriodFilter path="/boekhouding" active={period} />

      <section aria-labelledby="totaal-titel" className="mb-8">
        <h2 id="totaal-titel" className="sr-only">
          Totaal
        </h2>
        <div className="grid grid-cols-3 gap-2 sm:gap-3 [&>*]:min-w-0">
          <div className="card rounded-2xl border border-line bg-panel px-2.5 py-3 sm:p-4">
            <p className="truncate text-xs text-muted sm:text-sm">Netto<span className="hidden sm:inline"> {since ?? ""}</span></p>
            <p className={cx("mt-1 truncate text-[14px] font-semibold tabular-nums sm:text-3xl", tone(total.net))}>
              {formatSignedEuro(total.net)}
            </p>
          </div>
          <div className="card rounded-2xl border border-line bg-panel px-2.5 py-3 sm:p-4">
            <p className="text-xs text-muted sm:text-sm">Inkomsten</p>
            <p className="mt-1 truncate text-[14px] font-semibold tabular-nums text-ok sm:text-2xl">{formatSignedEuro(total.income)}</p>
          </div>
          <div className="card rounded-2xl border border-line bg-panel px-2.5 py-3 sm:p-4">
            <p className="text-xs text-muted sm:text-sm">Uitgaven</p>
            <p className="mt-1 truncate text-[14px] font-semibold tabular-nums sm:text-2xl">{formatSignedEuro(total.expenses)}</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="controle-titel" className="mb-8">
        <h2 id="controle-titel" className="mb-1 text-lg font-semibold">
          Controle
        </h2>
        <p className="mb-3 text-sm text-muted">
          Automatisch (Wise + crypto) naast wat je zelf ingaf, per maand sinds 1 september. Een verschil tot € 1 of 1% telt als klopt.
        </p>
        <CompareTable rows={compareRows} />
      </section>

      <h2 className="mb-3 text-lg font-semibold">Zelf ingegeven</h2>
      <div className="mb-8">
        <AddEntryForm date={todayISO()} />
      </div>

      {entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">
          {all.length === 0
            ? "Nog geen regels. Voeg hierboven je eerste inkomst of uitgave toe."
            : `Geen regels ${PERIOD_PHRASE[period]}. Kies een langere periode hierboven.`}
        </p>
      ) : (
        <>
          <section aria-labelledby="categorie-titel" className="mb-10">
            <h2 id="categorie-titel" className="mb-3 text-lg font-semibold">
              Waaraan
            </h2>
            <ul className="space-y-2 card rounded-2xl border border-line bg-panel p-4">
              {categories.map((c) => (
                <li key={c.category}>
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-[15px]">
                      {CATEGORY_LABEL[c.category]} <span className="text-xs text-faint">{c.count}×</span>
                    </span>
                    <span className={cx("text-[15px] font-semibold tabular-nums", tone(c.net))}>
                      {formatSignedEuro(c.net)}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden="true">
                    <div
                      className={cx("h-full rounded-full", c.net > 0 ? "bg-ok" : "bg-line-strong")}
                      style={{ width: `${Math.round((Math.abs(c.net) / maxCategory) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="maanden-titel">
            <h2 id="maanden-titel" className="mb-3 text-lg font-semibold">
              Per maand
            </h2>
            <div className="space-y-4">
              {months.map((m) => (
                <article key={m.month} className="card rounded-2xl border border-line bg-panel p-4">
                  <header className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
                    <h3 className="text-[16px] font-semibold capitalize">{monthLabel(m.month)}</h3>
                    <p className="text-sm text-muted">
                      Maand{" "}
                      <span className={cx("font-semibold tabular-nums", tone(m.net))}>{formatSignedEuro(m.net)}</span>
                      <span className="mx-2 text-faint">·</span>
                      Totaal tot hier{" "}
                      <span className={cx("font-semibold tabular-nums", tone(m.cumulative))}>
                        {formatSignedEuro(m.cumulative)}
                      </span>
                    </p>
                  </header>
                  <ul className="divide-y divide-line">
                    {m.entries.map((e) => (
                      <EntryRow key={e.id} entry={e} />
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </section>
        </>
      )}

      <section aria-labelledby="auto-titel" className="mt-10">
        <h2 id="auto-titel" className="mb-1 text-lg font-semibold">
          Automatisch: Wise en crypto
        </h2>
        <p className="mb-3 text-sm text-muted">
          Rechtstreeks uit Wise (sinds 1 september), je bitcoin-wallet en je BTC-aanpassingen in Financiën. Alleen lezen.
        </p>
        <AutoLedger items={autoInPeriod} notes={auto.notes} />
      </section>
    </>
  );
}
