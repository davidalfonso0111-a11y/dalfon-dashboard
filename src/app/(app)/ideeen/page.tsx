import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { loadProjects } from "@/lib/projects/data";
import { loadIdeas } from "@/lib/ideas/data";
import { groupIdeas } from "@/lib/ideas/logic";
import { PageHeader } from "@/components/ui";
import { PeriodFilter } from "@/components/period-filter";
import { PERIOD_PHRASE, inRange, parsePeriod, periodRange } from "@/lib/period";
import { todayISO } from "@/lib/dates";
import { LoadError } from "@/components/load-error";
import { AddIdeaForm } from "@/components/ideas/add-idea-form";
import { IdeaSections } from "@/components/ideas/idea-sections";

export const metadata: Metadata = { title: "Ideeën" };

export default async function IdeasPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const user = await requireFeature("ideas");
  // Ideeën blijven standaard allemaal zichtbaar; de filter toont wat je in een periode opschreef.
  const period = parsePeriod((await searchParams).periode, "alles");
  const range = periodRange(period, todayISO());
  const canProjects = canUse(user, "projects");
  const [result, projects] = await Promise.all([loadIdeas(), canProjects ? loadProjects() : Promise.resolve(null)]);
  const projectByIdea: Record<string, string> = {};
  if (projects?.ok) for (const p of projects.data) if (p.idea_id) projectByIdea[p.idea_id] = p.name;
  const shown = result.ok ? result.data.filter((i) => inRange(i.created_at, range)) : null;
  const groups = shown ? groupIdeas(shown) : null;

  return (
    <>
      <PageHeader eyebrow="Werk" title="Ideeën">
        Schrijf een idee op zodra het binnenschiet. Elk idee verschijnt bij Projecten als voorgesteld project, en met één
        klik maak je er een echt project van.
      </PageHeader>
      <div className="mb-8">
        <AddIdeaForm />
      </div>
      <PeriodFilter path="/ideeen" active={period} fallback="alles" />
      {shown && period !== "alles" ? (
        <p className="mb-4 px-1 text-sm text-muted">
          {shown.length} {shown.length === 1 ? "idee" : "ideeën"} opgeschreven {PERIOD_PHRASE[period]}.
        </p>
      ) : null}
      {groups ? <IdeaSections groups={groups} projectByIdea={projectByIdea} canProjects={canProjects} /> : <LoadError what="Je ideeën" />}
    </>
  );
}
