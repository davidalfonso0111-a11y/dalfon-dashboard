import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { loadProjects } from "@/lib/projects/data";
import { loadIdeas } from "@/lib/ideas/data";
import { groupIdeas } from "@/lib/ideas/logic";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { AddIdeaForm } from "@/components/ideas/add-idea-form";
import { IdeaSections } from "@/components/ideas/idea-sections";

export const metadata: Metadata = { title: "Ideeën" };

export default async function IdeasPage() {
  const user = await requireFeature("ideas");
  const canProjects = canUse(user, "projects");
  const [result, projects] = await Promise.all([loadIdeas(), canProjects ? loadProjects() : Promise.resolve(null)]);
  const projectByIdea: Record<string, string> = {};
  if (projects?.ok) for (const p of projects.data) if (p.idea_id) projectByIdea[p.idea_id] = p.name;
  const groups = result.ok ? groupIdeas(result.data) : null;

  return (
    <>
      <PageHeader eyebrow="Werk" title="Ideeën">
        Schrijf een idee op zodra het binnenschiet. Elk idee verschijnt bij Projecten als voorgesteld project, en met één
        klik maak je er een echt project van.
      </PageHeader>
      <div className="mb-8">
        <AddIdeaForm />
      </div>
      {groups ? <IdeaSections groups={groups} projectByIdea={projectByIdea} canProjects={canProjects} /> : <LoadError what="Je ideeën" />}
    </>
  );
}
