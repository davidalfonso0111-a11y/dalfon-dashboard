import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { todayISO } from "@/lib/dates";
import { loadLedger } from "@/lib/ledger/data";
import { SOURCE_LABEL, formatSignedEuro } from "@/lib/ledger/logic";
import { loadHoldings } from "@/lib/finance/data";
import { loadBtcPriceEur } from "@/lib/finance/btc-price";
import { formatEuro, netWorth } from "@/lib/finance/logic";
import { loadWiseAccount } from "@/lib/wise/client";
import { loadBtcWallet } from "@/lib/btcwallet/client";
import { loadTasks } from "@/lib/tasks/data";
import { groupTasks } from "@/lib/tasks/logic";
import { loadProjects } from "@/lib/projects/data";
import { projectStats } from "@/lib/projects/logic";
import { loadClipping } from "@/lib/clipping/data";
import { clipStats } from "@/lib/clipping/logic";
import { loadMonthTrades } from "@/lib/trading/data";
import { formatUsd, monthStats, totalsByDay } from "@/lib/trading/logic";
import { changePct, incomeByProject, incomeBySource, periodTotals } from "@/lib/overview/logic";
import {
  PERIOD_PHRASE,
  inRange,
  periodBuckets,
  periodRange,
  previousRange,
  sumByBucket,
  type Period,
} from "@/lib/period";
import { loadTradingPayouts } from "@/lib/trading/payout-data";
import { formatDollar } from "@/lib/trading/payouts";
import { PeriodFilter } from "@/components/period-filter";
import { BarList, Panel, ProgressBar, StatTile } from "@/components/charts/widgets";
import { AreaChart } from "@/components/charts/area-chart";
import { BarChart } from "@/components/charts/bar-chart";
import { Ring } from "@/components/charts/glas3d";
import { UitkomstenRing } from "@/components/trading/trading-charts";
import { opgeteld, perDag } from "@/lib/trading/charts";
import { IconCheck, IconClip, IconCoins, IconProjects, IconTrend, IconWallet } from "@/components/icons";
import { cx } from "@/components/ui";
import { compactNumber } from "@/components/charts/format";

const compact = { format: compactNumber };
const SOURCE_FILL = ["fill-chart-1", "fill-chart-2", "fill-chart-3", "fill-chart-4", "fill-chart-5"] as const;
const SOURCE_BAR = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"] as const;

function linkClass() {
  return "text-sm text-accent-soft hover:underline";
}

/** Bovenste deel van Overzicht: cijfers, grafieken en projecten. Toont alleen wat je mag zien. */
export async function OverviewDashboard({ period }: { period: Period }) {
  const user = await requireUser();
  const today = todayISO();
  const month = today.slice(0, 7);
  const range = periodRange(period, today);
  const prev = previousRange(period, today);
  const phrase = PERIOD_PHRASE[period];

  const accounting = canUse(user, "accounting");
  const [ledger, holdings, btc, tasks, projects, clipping, trades, payouts, wise, wallet] = await Promise.all([
    accounting ? loadLedger() : null,
    accounting ? loadHoldings() : null,
    accounting ? loadBtcPriceEur() : null,
    canUse(user, "tasks") ? loadTasks(0) : null,
    canUse(user, "projects") ? loadProjects() : null,
    canUse(user, "clipping") ? loadClipping() : null,
    canUse(user, "trading") ? loadMonthTrades(month) : null,
    canUse(user, "trading") ? loadTradingPayouts() : null,
    accounting ? loadWiseAccount() : null,
    accounting ? loadBtcWallet() : null,
  ]);

  const entries = ledger?.ok ? ledger.data : null;
  const totals = entries ? periodTotals(entries, range.from, range.to) : null;
  const prevTotals = entries && prev ? periodTotals(entries, prev.from, prev.to) : null;
  const change = totals && prevTotals ? changePct(totals.net, prevTotals.net) : null;
  const projectIncome = entries && projects?.ok ? incomeByProject(entries, projects.data, range.from, range.to) : null;
  const projectIncomeTotal = projectIncome?.reduce((s, p) => s + p.income, 0) ?? 0;
  const periodPayouts = payouts?.ok ? payouts.data.filter((p) => inRange(p.entry_date, range)) : null;
  const payoutUsd = periodPayouts?.reduce((s, p) => s + (p.amount_usd_cents ?? 0), 0) ?? 0;
  const periodClips = clipping?.ok ? clipping.data.clips.filter((c) => inRange(c.posted_on, range)) : null;
  const periodViews = periodClips?.reduce((s, c) => s + c.views, 0) ?? 0;
  const worth = holdings?.ok ? netWorth(
        holdings.data,
        btc ?? null,
        wise?.state === "ok" ? wise.data.totals : null,
        wallet?.state === "ok" ? wallet.data.sats : 0,
      ) : null;
  const taskGroups = tasks?.ok ? groupTasks(tasks.data, today) : null;
  const pStats = projects?.ok ? projectStats(projects.data) : null;
  const cStats = clipping?.ok ? clipStats(clipping.data.clips, today) : null;
  const tradeTotals = trades?.ok ? totalsByDay(trades.data) : null;
  const tStats = tradeTotals ? monthStats(tradeTotals, month) : null;

  const tiles = [
    totals
      ? (
          <StatTile
            key="net"
            hero
            href="/boekhouding"
            label={`Verdiend ${phrase}`}
            value={formatSignedEuro(totals.net)}
            tone={totals.net > 0 ? "ok" : totals.net < 0 ? "bad" : "default"}
            icon={<IconCoins width={18} height={18} />}
            sub={
              change === null ? (
                `${formatEuro(totals.income)} inkomsten`
              ) : (
                <span className={change >= 0 ? "text-ok" : "text-bad-text"}>
                  {change >= 0 ? "▲" : "▼"} {Math.abs(change)}% t.o.v. periode ervoor
                </span>
              )
            }
          />
        )
      : null,
    totals
      ? (
          <StatTile
            key="income"
            href="/boekhouding"
            label={`Inkomsten ${phrase}`}
            value={formatEuro(totals.income)}
            icon={<IconTrend width={18} height={18} />}
            sub={`${formatEuro(Math.abs(totals.expenses))} uitgaven`}
          />
        )
      : null,
    projectIncome
      ? (
          <StatTile
            key="project-income"
            href="/projecten"
            label={`Projecten ${phrase}`}
            value={formatEuro(projectIncomeTotal)}
            icon={<IconProjects width={18} height={18} />}
            sub={projectIncome.length > 0 ? `uit ${projectIncome.length} ${projectIncome.length === 1 ? "project" : "projecten"}` : "nog geen projectinkomsten"}
          />
        )
      : null,
    worth
      ? (
          <StatTile
            key="worth"
            href="/financien"
            label="Vermogen"
            value={worth.totalCents === null ? "—" : formatEuro(worth.totalCents)}
            icon={<IconWallet width={18} height={18} />}
            sub={worth.totalCents === null ? "BTC-koers niet beschikbaar" : `waarvan BTC ${formatEuro(worth.btcCents ?? 0)}`}
          />
        )
      : null,
    taskGroups
      ? (
          <StatTile
            key="tasks"
            href="/taken"
            label="Te doen vandaag"
            value={String(taskGroups.today.length + taskGroups.overdue.length)}
            tone={taskGroups.overdue.length > 0 ? "bad" : "default"}
            icon={<IconCheck width={18} height={18} />}
            sub={taskGroups.overdue.length > 0 ? `${taskGroups.overdue.length} achterstallig` : `${taskGroups.upcoming.length} gepland`}
          />
        )
      : null,
    pStats
      ? (
          <StatTile
            key="projects"
            href="/projecten"
            label="Actieve projecten"
            value={String(pStats.active)}
            icon={<IconProjects width={18} height={18} />}
            sub={`gem. ${pStats.averageProgress}% klaar`}
          />
        )
      : null,
    cStats
      ? (
          <StatTile
            key="clips"
            href="/clipping"
            label={`Clip-views ${phrase}`}
            value={compact.format(periodViews)}
            icon={<IconClip width={18} height={18} />}
            sub={`${periodClips?.length ?? 0} clips · totaal ${compact.format(cStats.views)}`}
          />
        )
      : null,
    tStats
      ? (
          <StatTile
            key="trading"
            href="/trading/payouts"
            label={`Payouts ${phrase}`}
            value={formatDollar(payoutUsd)}
            tone={payoutUsd > 0 ? "ok" : "default"}
            icon={<IconTrend width={18} height={18} />}
            sub={`P&L deze maand ${formatUsd(tStats.sum)}`}
          />
        )
      : null,
  ].filter(Boolean);

  const activeProjects = projects?.ok
    ? projects.data.filter((p) => p.status === "active").sort((a, b) => b.progress - a.progress).slice(0, 6)
    : [];
  const sources = entries ? incomeBySource(entries, range.from, range.to) : [];
  const buckets = periodBuckets(period, today, entries?.at(-1)?.entry_date);
  const netSeries = entries ? sumByBucket(entries, buckets, (e) => e.entry_date, (e) => e.amount_cents) : [];

  const netCum = buckets.map((b, i) => ({ label: b.label, long: `Totaal t/m ${b.label}`, value: netSeries.slice(0, i + 1).reduce((s, v) => s + v, 0) }));

  if (tiles.length === 0) return null;

  return (
    <div className="mb-10 space-y-4">
      <PeriodFilter path="/" active={period} className="!mb-0" />
      <div className={cx("grid grid-cols-2 gap-3", tiles.length % 4 === 0 ? "lg:grid-cols-4" : "lg:grid-cols-3")}>{tiles}</div>

      {entries ? (
        <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
          <Panel
            title={period === "6m" || period === "jaar" ? "Netto per maand" : period === "alles" ? "Netto per jaar" : "Netto per dag"}
            eyebrow={period === "dag" || period === "week" ? "Laatste 14 dagen" : phrase}
            action={<Link href="/financien" className={linkClass()}>Financiën</Link>}
          >
            <BarChart
              label={`Netto inkomsten, ${phrase}`}
              kind="eur"
              tone="signed"
              data={buckets.map((b, i) => ({ label: b.label, long: b.label, value: netSeries[i] }))}
            />
          </Panel>
          <Panel title="Inkomsten per bron" eyebrow={phrase}>
            {sources.every((s) => s.income === 0) ? (
              <p className="py-8 text-center text-sm text-muted">
                Geen inkomsten {phrase}. <Link href="/boekhouding" className="underline">Boek er een</Link>.
              </p>
            ) : (
              <Ring
                label="Inkomsten per bron"
                delen={sources.map((s, i) => ({
                  key: s.source,
                  label: SOURCE_LABEL[s.source],
                  value: s.income,
                  display: formatEuro(s.income),
                  fill: SOURCE_FILL[i % SOURCE_FILL.length],
                  dot: SOURCE_BAR[i % SOURCE_BAR.length],
                }))}
              />
            )}
          </Panel>
        </div>
      ) : null}

      {entries && netSeries.some((v) => v !== 0) ? (
        <Panel title="Opgeteld verloop" eyebrow={period === "dag" || period === "week" ? "Laatste 14 dagen" : phrase}>
          <AreaChart label={`Opgeteld netto, ${phrase}`} kind="eur" height={240} data={netCum} />
        </Panel>
      ) : null}

      {trades?.ok && tradeTotals && trades.data.length > 0 ? (
        <div className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
          <Panel title="Trading deze maand" action={<Link href="/trading" className={linkClass()}>Trading</Link>}>
            <AreaChart label="Tradingresultaat deze maand, opgeteld" kind="usd" height={240} data={opgeteld(perDag(tradeTotals))} />
          </Panel>
          <Panel title="Uitkomsten van je trades" eyebrow="Deze maand">
            <UitkomstenRing trades={trades.data} />
          </Panel>
        </div>
      ) : null}

      {projectIncome ? (
        <Panel
          title="Inkomsten per project"
          eyebrow={phrase}
          action={<Link href="/boekhouding" className={linkClass()}>Boekhouding</Link>}
        >
          {projectIncome.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              Geen projectinkomsten {phrase}. Boek ze bij een project op <Link href="/projecten" className="underline">Projecten</Link>.
            </p>
          ) : (
            <BarList
              items={projectIncome.slice(0, 8).map((p, i) => ({
                key: p.id,
                label: p.name,
                value: p.income,
                display: formatEuro(p.income),
                sub: `${p.count}×`,
                bar: SOURCE_BAR[i % SOURCE_BAR.length],
              }))}
            />
          )}
        </Panel>
      ) : null}

      {projects?.ok ? (
        <Panel
          title="Projecten in uitvoering"
          eyebrow="Voortgang"
          action={<Link href="/projecten" className={linkClass()}>Alle projecten</Link>}
        >
          {activeProjects.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">Geen actieve projecten.</p>
          ) : (
            <ul className="grid gap-x-8 gap-y-4 md:grid-cols-2">
              {activeProjects.map((p) => (
                <li key={p.id} className="min-w-0">
                  <div className="mb-1.5 flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate font-medium">
                      {p.name}
                      <span
                        className={cx(
                          "ml-2 text-[11px] font-semibold uppercase tracking-wider",
                          p.scope === "external" ? "text-chart-2" : "text-accent-soft",
                        )}
                      >
                        {p.scope === "external" ? "Extern" : "Intern"}
                      </span>
                    </span>
                    <span className="shrink-0 font-display text-sm font-bold tabular-nums">{p.progress}%</span>
                  </div>
                  <ProgressBar value={p.progress} />
                  {p.earned_cents || p.budget_cents ? (
                    <p className="mt-1 text-xs text-faint">
                      {formatEuro(p.earned_cents)} verdiend
                      {p.budget_cents ? ` van ${formatEuro(p.budget_cents)}` : ""}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Panel>
      ) : null}
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div className="mb-10 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-hidden="true">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="h-[108px] animate-pulse card rounded-2xl border border-line bg-panel" />
      ))}
    </div>
  );
}
