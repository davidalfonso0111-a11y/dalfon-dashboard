import type { Metadata } from "next";
import Link from "next/link";
import { requireFeature } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { todayISO } from "@/lib/dates";
import { loadProjects } from "@/lib/projects/data";
import { loadIdeas } from "@/lib/ideas/data";
import { formatEuro } from "@/lib/finance/logic";
import { filterProjects, parseView, projectStats, suggestedIdeas } from "@/lib/projects/logic";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { BarList, LinkTabs, Panel, StatTile } from "@/components/charts/widgets";
import { PeriodFilter } from "@/components/period-filter";
import { PERIOD_PHRASE, parsePeriod, periodRange } from "@/lib/period";
import { loadLedger } from "@/lib/ledger/data";
import { incomeByProject } from "@/lib/overview/logic";
import { listVercelProjects } from "@/lib/vercel/client";
import { unlinkedProjects } from "@/lib/vercel/rules";
import { VercelImportList } from "@/components/projects/vercel-import";
import { AddProjectForm } from "@/components/projects/forms";
import { ProjectCard } from "@/components/projects/project-card";
import { SuggestedIdea } from "@/components/projects/suggested-idea";

export const metadata: Metadata = { title: "Projecten" };

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ weergave?: string; periode?: string }>;
}) {
  const user = await requireFeature("projects");
  const params = await searchParams;
  const view = parseView(params.weergave);
  // Standaard alles: "Verdiend" telt dan alles op, zoals voorheen.
  const period = parsePeriod(params.periode, "alles");
  const today = todayISO();
  const range = periodRange(period, today);
  const [result, ideas, ledger, vercel] = await Promise.all([
    loadProjects(),
    canUse(user, "ideas") ? loadIdeas() : Promise.resolve(null),
    canUse(user, "accounting") ? loadLedger() : Promise.resolve(null),
    user.isAdmin ? listVercelProjects() : Promise.resolve(null),
  ]);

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
  const shown = filterProjects(all, view);
  const suggestions = ideas?.ok ? suggestedIdeas(ideas.data, all) : [];
  const ideaTitles = new Map(ideas?.ok ? ideas.data.map((i) => [i.id, i.title]) : []);
  const periodParam = period === "alles" ? undefined : period;
  const href = (v: string) => {
    const q = new URLSearchParams();
    if (v !== "all") q.set("weergave", v);
    if (periodParam) q.set("periode", periodParam);
    return q.size ? `/projecten?${q}` : "/projecten";
  };
  const income = ledger?.ok ? incomeByProject(ledger.data, all, range.from, range.to) : null;
  const earned = income ? income.reduce((s, p) => s + p.income, 0) : stats.earnedCents;
  const linkedVercel = all.map((p) => p.vercel_project_id);
  const vercelOptions =
    vercel?.state === "ok"
      ? vercel.data.map((v) => ({ id: v.id, name: v.name, taken: linkedVercel.includes(v.id) }))
      : null;
  const toImport = vercel?.state === "ok" ? unlinkedProjects(vercel.data, linkedVercel) : [];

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

      {suggestions.length > 0 ? (
        <section aria-labelledby="voorstellen-titel" className="mb-10">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="voorstellen-titel" className="font-display text-lg font-bold">
              Voorgestelde projecten <span className="ml-1 text-base font-normal text-faint">{suggestions.length}</span>
            </h2>
            <Link href="/ideeen" className="text-sm text-accent-soft hover:underline">
              Nieuw idee toevoegen
            </Link>
          </div>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {suggestions.slice(0, 9).map((i) => (
              <SuggestedIdea key={i.id} id={i.id} title={i.title} body={i.body} />
            ))}
          </ul>
          {suggestions.length > 9 ? (
            <p className="mt-2 text-sm text-faint">
              En nog {suggestions.length - 9} in <Link href="/ideeen" className="underline">Ideeën</Link>.
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="mb-6">
        <AddProjectForm />
      </div>

      {vercel ? (
        <details className="mb-6 rounded-2xl border border-line bg-panel" open={vercel.state === "ok" && toImport.length > 0 && all.length === 0}>
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
            <span>Importeren uit Vercel</span>
            <span className="text-sm font-normal text-muted">
              {vercel.state === "ok"
                ? toImport.length === 0
                  ? "alles gekoppeld"
                  : `${toImport.length} nog niet in je dashboard`
                : "nog niet ingesteld"}
            </span>
          </summary>
          <div className="border-t border-line px-4 pb-3 pt-1">
            {vercel.state === "ok" ? (
              toImport.length === 0 ? (
                <p className="py-3 text-sm text-muted">Al je Vercel-projecten staan in je dashboard.</p>
              ) : (
                <VercelImportList
                  items={toImport.map((v) => ({
                    id: v.id,
                    name: v.name,
                    productionUrl: v.productionUrl,
                    repo: v.repo,
                    framework: v.framework,
                  }))}
                />
              )
            ) : (
              <p className="py-3 text-sm text-muted">
                {vercel.detail}. Zet een Vercel-token als <code className="text-text">VERCEL_API_TOKEN</code> (en je team-ID als{" "}
                <code className="text-text">VERCEL_TEAM_ID</code>) bij Environment Variables van je Vercel-project en deploy opnieuw.
              </p>
            )}
            <p className="pt-2 text-xs text-faint">
              Een bestaand project (bv. uit een idee) koppel je bij Beheren op de projectkaart.
            </p>
          </div>
        </details>
      ) : null}

      <LinkTabs
        active={view}
        tabs={[
          { id: "all", label: "Lopend", href: href("all"), count: stats.internal + stats.external },
          { id: "internal", label: "Intern", href: href("internal"), count: stats.internal },
          { id: "external", label: "Extern", href: href("external"), count: stats.external },
          { id: "done", label: "Afgerond", href: href("done"), count: stats.done },
        ]}
      />

      {shown.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">
          {all.length === 0
            ? "Nog geen projecten. Maak er hierboven een aan, of start er een vanuit een idee."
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
            />
          ))}
        </div>
      )}
    </>
  );
}
