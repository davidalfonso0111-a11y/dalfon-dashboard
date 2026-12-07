import type { Metadata } from "next";
import Link from "next/link";
import { requireFeature } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { formatDayMonth, todayISO } from "@/lib/dates";
import { loadProjects } from "@/lib/projects/data";
import { loadIdeas } from "@/lib/ideas/data";
import { formatEuro } from "@/lib/finance/logic";
import { filterProjects, parseView, portfolioProjects, projectStats, searchProjects, suggestedIdeas } from "@/lib/projects/logic";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { BarList, LinkTabs, Panel, StatTile } from "@/components/charts/widgets";
import { PeriodFilter } from "@/components/period-filter";
import { PERIOD_PHRASE, parsePeriod, periodRange } from "@/lib/period";
import { loadLedger } from "@/lib/ledger/data";
import { incomeByProject } from "@/lib/overview/logic";
import { listVercelProjects } from "@/lib/vercel/client";
import { unlinkedProjects } from "@/lib/vercel/rules";
import { ProjectCard } from "@/components/projects/project-card";
import { loadTasks, projectTasksReady } from "@/lib/tasks/data";
import type { Task } from "@/lib/tasks/logic";
import { SuggestedIdea } from "@/components/projects/suggested-idea";
import { MergeProjects } from "@/components/projects/merge-projects";

export const metadata: Metadata = { title: "Projecten" };

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ weergave?: string; periode?: string; zoek?: string; idee?: string }>;
}) {
  const user = await requireFeature("projects");
  const params = await searchParams;
  const view = parseView(params.weergave);
  // Standaard alles: "Verdiend" telt dan alles op, zoals voorheen.
  const period = parsePeriod(params.periode, "alles");
  const today = todayISO();
  const range = periodRange(period, today);
  const [result, ideas, ledger, vercel, tasks, tasksReady] = await Promise.all([
    loadProjects(),
    canUse(user, "ideas") ? loadIdeas() : Promise.resolve(null),
    canUse(user, "accounting") ? loadLedger() : Promise.resolve(null),
    user.isAdmin ? listVercelProjects() : Promise.resolve(null),
    canUse(user, "tasks") ? loadTasks(200) : Promise.resolve(null),
    canUse(user, "tasks") ? projectTasksReady() : Promise.resolve(false),
  ]);
  // Taken per project. Alleen als de kolom project_id al bestaat (anders blijft het blok weg).
  const tasksByProject = new Map<string, Task[]>();
  if (tasks?.ok) for (const t of tasks.data) if (t.project_id) tasksByProject.set(t.project_id, [...(tasksByProject.get(t.project_id) ?? []), t]);

  if (!result.ok) {
    return (
      <>
        <PageHeader eyebrow="Werk" title="Projecten" />
        <LoadError what="Je projecten" />
      </>
    );
  }

  const all = result.data;
  const stats = projectStats(all);
  const query = typeof params.zoek === "string" ? params.zoek.slice(0, 100) : "";
  const inView = filterProjects(all, view);
  const shown = searchProjects(inView, query);
  const suggestions = ideas?.ok ? suggestedIdeas(ideas.data, all) : [];
  const openIdea = typeof params.idee === "string" ? params.idee : null;
  // Het idee waarop je klikte (bv. vanuit Ideeën) altijd tonen, ook als het buiten de eerste 9 valt.
  const visibleSuggestions = [
    ...suggestions.filter((i) => i.id === openIdea),
    ...suggestions.filter((i) => i.id !== openIdea),
  ].slice(0, 9);
  const ideaTitles = new Map(ideas?.ok ? ideas.data.map((i) => [i.id, i.title]) : []);
  const periodParam = period === "alles" ? undefined : period;
  const href = (v: string) => {
    const q = new URLSearchParams();
    if (v !== "all") q.set("weergave", v);
    if (periodParam) q.set("periode", periodParam);
    if (query) q.set("zoek", query);
    return q.size ? `/projecten?${q}` : "/projecten";
  };
  const clearHref = (() => {
    const q = new URLSearchParams();
    if (view !== "all") q.set("weergave", view);
    if (periodParam) q.set("periode", periodParam);
    return q.size ? `/projecten?${q}` : "/projecten";
  })();
  const income = ledger?.ok ? incomeByProject(ledger.data, all, range.from, range.to) : null;
  const earned = income ? income.reduce((s, p) => s + p.income, 0) : stats.earnedCents;
  const linkedVercel = all.flatMap((p) => [p.vercel_project_id, ...p.extra_vercel_ids]);
  const vercelOptions =
    vercel?.state === "ok"
      ? vercel.data.map((v) => ({ id: v.id, name: v.name, taken: linkedVercel.includes(v.id) }))
      : null;
  const vercelChoices =
    vercel?.state === "ok"
      ? unlinkedProjects(vercel.data, linkedVercel).map((v) => ({ id: v.id, name: v.name, url: v.productionUrl }))
      : null;
  const vercelNote =
    vercel && vercel.state !== "ok"
      ? `${vercel.detail}. Zet VERCEL_API_TOKEN (en VERCEL_TEAM_ID) bij Environment Variables in Vercel en deploy opnieuw.`
      : null;

  return (
    <>
      <PageHeader eyebrow="Werk" title="Projecten">
        Alles waar je aan werkt: voortgang, intern of extern, wat het opbrengt en alle links. Ideeën verschijnen hier als
        voorgestelde projecten.
      </PageHeader>

      <PeriodFilter path="/projecten" active={period} fallback="alles" keep={{ weergave: view === "all" ? undefined : view }} />

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile hero label="Actieve projecten" value={String(stats.active)} sub={`${stats.internal} intern · ${stats.external} extern`} />
        <StatTile label="Gem. voortgang" value={`${stats.averageProgress}%`} sub="van actieve projecten" />
        <StatTile label={`Verdiend ${PERIOD_PHRASE[period]}`} value={formatEuro(earned)} tone={earned > 0 ? "ok" : "default"} sub="via projecten" />
        <StatTile label="Nog te verdienen" value={formatEuro(stats.pipelineCents)} sub="verwacht min ontvangen" />
      </div>

      {income && income.length > 0 ? (
        <Panel title="Inkomsten per project" eyebrow={PERIOD_PHRASE[period]} className="mb-10">
          <BarList
            items={income.slice(0, 8).map((p, i) => ({
              key: p.id,
              label: p.name,
              value: p.income,
              display: formatEuro(p.income),
              sub: `${p.count}×`,
              bar: ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"][i % 5],
            }))}
          />
        </Panel>
      ) : null}

      <section aria-labelledby="voorstellen-titel" className="mb-10">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="voorstellen-titel" className="font-display text-lg font-bold">
            Nieuw project starten{" "}
            {suggestions.length > 0 ? <span className="ml-1 text-base font-normal text-faint">{suggestions.length} ideeën</span> : null}
          </h2>
          <Link href="/ideeen" className="text-sm text-accent-soft hover:underline">
            Nieuw idee opschrijven
          </Link>
        </div>
        {suggestions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted">
            Een project start altijd vanuit een idee. Schrijf eerst een idee op in{" "}
            <Link href="/ideeen" className="text-accent-soft underline">
              Ideeën
            </Link>
            ; het verschijnt dan hier.
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">Klik op een idee en kies: importeren uit Vercel of starten zonder Vercel.</p>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visibleSuggestions.map((i) => (
                <SuggestedIdea
                  key={i.id}
                  id={i.id}
                  title={i.title}
                  body={i.body}
                  vercel={vercelChoices}
                  vercelNote={vercelNote}
                  initiallyOpen={i.id === openIdea}
                />
              ))}
            </ul>
            {suggestions.length > 9 ? (
              <p className="mt-2 text-sm text-faint">
                En nog {suggestions.length - 9} in <Link href="/ideeen" className="underline">Ideeën</Link>.
              </p>
            ) : null}
          </>
        )}
      </section>

      <form method="get" action="/projecten" role="search" className="mb-4 flex gap-2">
        {view !== "all" ? <input type="hidden" name="weergave" value={view} /> : null}
        {periodParam ? <input type="hidden" name="periode" value={periodParam} /> : null}
        <label htmlFor="project-zoek" className="sr-only">
          Zoek een project op naam of datum
        </label>
        <input
          id="project-zoek"
          name="zoek"
          type="search"
          defaultValue={query}
          maxLength={100}
          autoComplete="off"
          placeholder="Zoek op naam, klant of datum"
          title="Bv. Payable, Bakkerij Jan, 2026-11, 02/12 of december"
          className="h-11 min-w-0 flex-1 card rounded-2xl border border-line bg-panel px-4 text-[15px] text-text placeholder:text-faint focus:border-accent focus:outline-none"
        />
        <button type="submit" className="h-11 shrink-0 rounded-xl bg-raised px-4 text-sm font-medium hover:bg-line">
          Zoeken
        </button>
        {query ? (
          <Link href={clearHref} className="flex h-11 shrink-0 items-center rounded-xl px-3 text-sm text-muted hover:text-text" aria-label="Zoekopdracht wissen">
            Wissen
          </Link>
        ) : null}
      </form>

      <MergeProjects
        projects={all.map((p) => ({ id: p.id, name: p.name, date: formatDayMonth(p.created_at.slice(0, 10)) }))}
      />

      <LinkTabs
        active={view}
        tabs={[
          { id: "all", label: "Lopend", href: href("all"), count: stats.internal + stats.external },
          { id: "internal", label: "Intern", href: href("internal"), count: stats.internal },
          { id: "external", label: "Extern", href: href("external"), count: stats.external },
          { id: "done", label: "Afgerond", href: href("done"), count: stats.done },
          { id: "portfolio", label: "Portfolio", href: "/projecten/portfolio", count: portfolioProjects(all).length },
        ]}
      />

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">
          {all.length === 0
            ? "Nog geen projecten. Klik hierboven op een idee om je eerste project te starten."
            : query
              ? `Geen projecten gevonden voor "${query}".`
              : "Geen projecten in deze weergave."}
        </p>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          {shown.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              isFirst={index === 0}
              isLast={index === shown.length - 1}
              canGithub={user.isAdmin}
              today={today}
              ideaTitle={project.idea_id ? ideaTitles.get(project.idea_id) : null}
              vercelOptions={vercelOptions}
              tasks={tasksReady && tasks?.ok ? (tasksByProject.get(project.id) ?? []) : null}
            />
          ))}
        </div>
      )}
    </>
  );
}
