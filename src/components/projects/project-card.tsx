import { Suspense } from "react";
import { IconChevron } from "@/components/icons";
import type { Project } from "@/lib/projects/logic";
import { AddLinkForm } from "./forms";
import { LinkRowPending } from "./link-rows";
import { LinkStatus } from "./link-status";
import { GithubCommit, GithubCommitPending } from "./github-commit";
import { LinkManageRow, ProjectManage } from "./manage";
import { ProjectMoveButtons } from "./move-buttons";

export function ProjectCard({
  project,
  isFirst,
  isLast,
  canGithub,
}: {
  project: Project;
  isFirst: boolean;
  isLast: boolean;
  /** GitHub-koppeling gebruikt het token van de beheerder: alleen voor hem. */
  canGithub: boolean;
}) {
  const count = project.links.length;

  return (
    <section
      aria-labelledby={`p-${project.id}`}
      className="rounded-2xl border border-line bg-panel px-5 pb-2 pt-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h2
          id={`p-${project.id}`}
          className="min-w-0 break-words text-xl font-semibold tracking-[-0.005em] [font-stretch:92%]"
        >
          {project.name}
        </h2>
        <ProjectMoveButtons
          id={project.id}
          name={project.name}
          isFirst={isFirst}
          isLast={isLast}
        />
      </div>

      {count === 0 ? (
        <p className="mt-3 pb-3 text-[15px] text-muted">
          Nog geen onderdelen. Voeg hieronder bij Beheren een website of API toe.
        </p>
      ) : (
        <ul className="mt-2 divide-y divide-line">
          {project.links.map((link) => (
            <Suspense
              key={link.id}
              fallback={
                <LinkRowPending label={link.label} kind={link.kind} url={link.url} />
              }
            >
              <LinkStatus link={link} />
            </Suspense>
          ))}
        </ul>
      )}

      {canGithub && project.github_repo ? (
        <Suspense fallback={<GithubCommitPending repo={project.github_repo} />}>
          <GithubCommit repo={project.github_repo} />
        </Suspense>
      ) : null}

      <details className="group/manage mt-1 border-t border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm text-muted hover:text-text [&::-webkit-details-marker]:hidden">
          <IconChevron
            width={16}
            height={16}
            className="transition-transform group-open/manage:rotate-90"
          />
          Beheren
        </summary>
        <div className="space-y-6 pb-5 pt-2">
          <ProjectManage
            id={project.id}
            name={project.name}
            githubRepo={project.github_repo}
            canGithub={canGithub}
          />
          {count > 0 ? (
            <ul className="divide-y divide-line">
              {project.links.map((link) => (
                <LinkManageRow key={link.id} link={link} />
              ))}
            </ul>
          ) : null}
          <AddLinkForm projectId={project.id} />
        </div>
      </details>
    </section>
  );
}
