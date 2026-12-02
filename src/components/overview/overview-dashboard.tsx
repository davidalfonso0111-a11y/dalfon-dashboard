import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { addDays, formatDayMonth, todayISO } from "@/lib/dates";
import { loadLedger } from "@/lib/ledger/data";
import { SOURCE_LABEL, formatSignedEuro } from "@/lib/ledger/logic";
import { loadHoldings } from "@/lib/finance/data";
import { loadBtcPriceEur } from "@/lib/finance/btc-price";
import { formatEuro, netWorth } from "@/lib/finance/logic";
import { loadTasks } from "@/lib/tasks/data";
import { groupTasks } from "@/lib/tasks/logic";
import { loadProjects } from "@/lib/projects/data";
import { projectStats } from "@/lib/projects/logic";
import { loadClipping } from "@/lib/clipping/data";
import { clipStats } from "@/lib/clipping/logic";
import { loadMonthTrades } from "@/lib/trading/data";
import { formatUsd, monthStats, totalsByDay } from "@/lib/trading/logic";
import { changePct, dailyNet, incomeBySource, periodTotals } from "@/lib/overview/logic";
import { BarList, Panel, ProgressBar, StatTile } from "@/components/charts/widgets";
import { BarChart } from "@/components/charts/bar-chart";
import { IconCheck, IconClip, IconCoins, IconProjects, IconTrend, IconWallet } from "@/components/icons";
import { cx } from "@/components/ui";
import { compactNumber } from "@/components/charts/format";

const compact = { format: compactNumber };
const SOURCE_BAR = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"] as const;

function linkClass() {
  return "text-sm text-accent-soft hover:underline";
}

/** Bovenste deel van Overzicht: cijfers, grafieken en projecten. Toont alleen wat je mag zien. */
export async function OverviewDashboard() {
  const user = await requireUser();
  const today = todayISO();
  const month = today.slice(0, 7);
  const monthStart = `${month}-01`;
  // Zelfde aantal dagen vorige maand, om te vergelijken.
  const prevStart = addDays(monthStart, -1).slice(0, 7) + "-01";
  const dayOfMonth = Number(today.slice(8, 10));
  const prevSameDay = addDays(prevStart, dayOfMonth - 1);

  const accounting = canUse(user, "accounting");
  const [ledger, holdings, btc, tasks, projects, clipping, trades] = await Promise.all([
    accounting ? loadLedger() : null,
    accounting ? loadHoldings() : null,
    accounting ? loadBtcPriceEur() : null,
    canUse(user, "tasks") ? loadTasks(0) : null,
    canUse(user, "projects") ? loadProjects() : null,
    canUse(user, "clipping") ? loadClipping() : null,
    canUse(user, "trading") ? loadMonthTrades(month) : null,
  ]);

  const entries = ledger?.ok ? ledger.data : null;
  const todayTotals = entries ? periodTotals(entries, today, today) : null;
  const monthTotals = entries ? periodTotals(entries, monthStart, today) : null;
  const prevTotals = entries ? periodTotals(entries, prevStart, prevSameDay) : null;
  const change = monthTotals && prevTotals ? changePct(monthTotals.net, prevTotals.net) : null;
  const worth = holdings?.ok ? netWorth(holdings.data, btc ?? null) : null;
  const taskGroups = tasks?.ok ? groupTasks(tasks.data, today) : null;
  const pStats = projects?.ok ? projectStats(projects.data) : null;
  const cStats = clipping?.ok ? clipStats(clipping.data.clips, today) : null;
  const tradeTotals = trades?.ok ? totalsByDay(trades.data) : null;
  const tStats = tradeTotals ? monthStats(tradeTotals, month) : null;
  const tradeToday = tradeTotals?.get(today)?.sum ?? 0;

  const tiles = [
    entries && todayTotals
      ? (
          <StatTile
            key="today"
            hero
            href="/financien"
            label="Vandaag verdiend"
            value={formatSignedEuro(todayTotals.net)}
            tone={todayTotals.net > 0 ? "ok" : todayTotals.net < 0 ? "bad" : "default"}
            icon={<IconCoins width={18} height={18} />}
            sub={tStats ? `Trading vandaag ${formatUsd(tradeToday)}` : `${formatEuro(todayTotals.income)} binnen`}
          />
        )
      : null,
    monthTotals
      ? (
          <StatTile
            key="month"
            href="/boekhouding"
            label="Deze maand netto"
            value={formatSignedEuro(monthTotals.net)}
            tone={monthTotals.net > 0 ? "ok" : monthTotals.net < 0 ? "bad" : "default"}
            icon={<IconTrend width={18} height={18} />}
            sub={
              change === null ? (
                `${formatEuro(monthTotals.income)} inkomsten`
              ) : (
                <span className={change >= 0 ? "text-ok" : "text-bad-text"}>
                  {change >= 0 ? "▲" : "▼"} {Math.abs(change)}% t.o.v. vorige maand
                </span>
              )
            }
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
            label="Clip-views deze maand"
            value={compact.format(cStats.viewsThisMonth)}
            icon={<IconClip width={18} height={18} />}
            sub={`${cStats.clipsThisMonth} clips · totaal ${compact.format(cStats.views)}`}
          />
        )
      : null,
    tStats
      ? (
          <StatTile
            key="trading"
            href="/trading"
            label="Trading deze maand"
            value={formatUsd(tStats.sum)}
            tone={tStats.sum > 0 ? "ok" : tStats.sum < 0 ? "bad" : "default"}
            icon={<IconTrend width={18} height={18} />}
            sub={`${tStats.greenDays} groene · ${tStats.redDays} rode dagen`}
          />
        )
      : null,
  ].filter(Boolean);

  const activeProjects = projects?.ok
    ? projects.data.filter((p) => p.status === "active").sort((a, b) => b.progress - a.progress).slice(0, 6)
    : [];
  const sources = entries ? incomeBySource(entries, monthStart, today) : [];
  const daily = entries ? dailyNet(entries, today, 30) : [];

  if (tiles.length === 0) return null;

  return (
    <div className="mb-10 space-y-4">
      <div className={cx("grid grid-cols-2 gap-3", tiles.length % 3 === 0 || tiles.length > 4 ? "lg:grid-cols-3" : "lg:grid-cols-4")}>{tiles}</div>

      {entries ? (
        <div className="grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Panel title="Netto per dag" eyebrow="Laatste 30 dagen" action={<Link href="/financien" className={linkClass()}>Financiën</Link>}>
            <BarChart
              label="Netto inkomsten per dag, laatste 30 dagen"
              kind="eur"
              tone="signed"
              data={daily.map((d) => ({ label: formatDayMonth(d.date), long: formatDayMonth(d.date), value: d.value }))}
            />
          </Panel>
          <Panel title="Inkomsten per bron" eyebrow="Deze maand">
            {sources.every((s) => s.income === 0) ? (
              <p className="py-8 text-center text-sm text-muted">
                Nog geen inkomsten deze maand. <Link href="/boekhouding" className="underline">Boek er een</Link>.
              </p>
            ) : (
              <BarList
                items={sources.map((s, i) => ({
                  key: s.source,
                  label: SOURCE_LABEL[s.source],
                  value: s.income,
                  display: formatEuro(s.income),
                  bar: SOURCE_BAR[i],
                }))}
              />
            )}
          </Panel>
        </div>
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
        <div key={i} className="h-[108px] animate-pulse rounded-2xl border border-line bg-panel" />
      ))}
    </div>
  );
}
