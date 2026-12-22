import Link from "next/link";
import { TradingTabs } from "@/components/trading/trading-tabs";
import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { isValidISODate, todayISO } from "@/lib/dates";
import { loadMonthTrades } from "@/lib/trading/data";
import {
  monthGrid,
  monthStats,
  parseMonth,
  outcomesByDay,
  totalsByDay,
  weekRows,
} from "@/lib/trading/logic";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { Calendar, MonthNav, MonthStatsBar } from "@/components/trading/calendar";
import { DayPanel } from "@/components/trading/day-panel";
import { TradingCharts } from "@/components/trading/trading-charts";
import { WeekList } from "@/components/trading/week-list";
import { ExportPanel } from "@/components/trading/export-panel";

export const metadata: Metadata = { title: "Trading" };

export default async function TradingPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string | string[]; d?: string | string[] }>;
}) {
  await requireFeature("trading");
  const params = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  const today = todayISO();
  const ym = parseMonth(first(params.m), today);

  const d = first(params.d);
  const requested = d && isValidISODate(d) && d.startsWith(`${ym}-`) ? d : null;
  const selected = requested ?? (today.startsWith(`${ym}-`) ? today : null);

  const result = await loadMonthTrades(ym);

  return (
    <>
      <PageHeader
        eyebrow="Verdienen"
        title="Trading"
        actions={
          <Link
            href="/trading/payouts"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            <span aria-hidden="true" className="text-base leading-none">+</span> Payout toevoegen
          </Link>
        }
      >
        Je trades per dag, in USD.
      </PageHeader>
      <TradingTabs active="kalender" />
      <MonthNav ym={ym} todayMonth={today.slice(0, 7)} />
      {!result.ok ? (
        <LoadError what="Je trades" />
      ) : (
        (() => {
          const trades = result.data;
          const totals = totalsByDay(trades);
          const outcomes = outcomesByDay(trades);
          const grid = monthGrid(ym);
          return (
            <>
              <MonthStatsBar stats={monthStats(totals, ym)} />
              <Calendar ym={ym} grid={grid} totals={totals} outcomes={outcomes} today={today} selected={selected} />
              {selected ? (
                <DayPanel date={selected} trades={trades.filter((t) => t.trade_date === selected)} />
              ) : (
                <p className="mt-6 text-center text-sm text-muted">Kies een dag om trades toe te voegen.</p>
              )}
              <TradingCharts trades={trades} />
              <WeekList rows={weekRows(grid, totals)} today={today} />
              <ExportPanel ym={ym} />
            </>
          );
        })()
      )}
    </>
  );
}
