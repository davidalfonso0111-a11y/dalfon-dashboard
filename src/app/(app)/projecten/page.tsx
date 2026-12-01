import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { loadProjects } from "@/lib/projects/data";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { AddProjectForm } from "@/components/projects/forms";
import { ProjectCard } from "@/components/projects/project-card";

export const metadata: Metadata = { title: "Projecten" };

export default async function ProjectsPage() {
  const user = await requireFeature("projects");
  const result = await loadProjects();

  return (
    <>
      <PageHeader title="Projecten">
        Je websites en diensten per project, met een online-check bij elk bezoek.
      </PageHeader>

      <div className="mb-8">
        <AddProjectForm />
      </div>

      {!result.ok ? (
        <LoadError what="Je projecten" />
      ) : result.data.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">
          Nog geen projecten. Maak er hierboven een aan en voeg daarna je websites toe.
        </p>
      ) : (
        <div className="space-y-5">
          {result.data.map((project, index) => (
            <ProjectCard
              key={project.id}
              project={project}
              isFirst={index === 0}
              isLast={index === result.data.length - 1}
              canGithub={user.isAdmin}
            />
          ))}
        </div>
      )}
    </>
  );
}
