import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { loadIdeas } from "@/lib/ideas/data";
import { groupIdeas } from "@/lib/ideas/logic";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { AddIdeaForm } from "@/components/ideas/add-idea-form";
import { IdeaSections } from "@/components/ideas/idea-sections";

export const metadata: Metadata = { title: "Ideeën" };

export default async function IdeasPage() {
  await requireFeature("ideas");
  const result = await loadIdeas();
  const groups = result.ok ? groupIdeas(result.data) : null;

  return (
    <>
      <PageHeader title="Ideeën">
        Schrijf een idee op zodra het binnenschiet en kijk er later naar terug.
      </PageHeader>
      <div className="mb-8">
        <AddIdeaForm />
      </div>
      {groups ? <IdeaSections groups={groups} /> : <LoadError what="Je ideeën" />}
    </>
  );
}
