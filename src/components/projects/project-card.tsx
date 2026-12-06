import { Suspense } from "react";
import { IconChevron } from "@/components/icons";
import { cx } from "@/components/ui";
import { ProgressBar } from "@/components/charts/widgets";
import { formatEuro } from "@/lib/finance/logic";
import {
  PROJECT_STATUS_LABEL,
  SCOPE_LABEL,
  deadlineLabel,
  type Project,
} from "@/lib/projects/logic";
import { ProgressSlider } from "./progress-slider";
import { ProjectDetailsForm, ProjectIncomeForm } from "./details-form";
import { AddLinkForm } from "./forms";
import { LinkRowPending } from "./link-rows";
import { LinkStatus } from "./link-status";
import { GithubCommit, GithubCommitPending } from "./github-commit";
import { VercelInfo, VercelInfoPending } from "./vercel-info";
import { LinkManageRow, ProjectManage } from "./manage";
import { ProjectMoveButtons } from "./move-buttons";
import { ProjectDeleteButton } from "./delete-button";
import { ProjectTasks } from "./project-tasks";
import type { Task } from "@/lib/tasks/logic";

export function ProjectCard({
  project,
  isFirst,
  isLast,
  canGithub,
  today,
  ideaTitle,
  vercelOptions = null,
  tasks = null,
}: {
  /** Taken van dit project (null = geen toegang tot taken, of de SQL is nog niet gedraaid). */
  tasks?: Task[] | null;
  project: Project;
  isFirst: boolean;
  isLast: boolean;
  today: string;
  /** Titel van het idee waaruit dit project ontstond. */
  ideaTitle?: string | null;
  /** GitHub-koppeling gebruikt het token van de beheerder: alleen voor hem. */
  canGithub: boolean;
  /** Je Vercel-projecten (alleen beheerder, null = Vercel niet ingesteld). */
  vercelOptions?: { id: string; name: string; taken: boolean }[] | null;
}) {
  const count = project.links.length;
  const deadline = deadlineLabel(project.deadline, today);
  const budget = project.budget_cents;
  const earnedPct = budget ? Math.round((Math.max(0, project.earned_cents) / budget) * 100) : null;

  return (
    <section
      aria-labelledby={`p-${project.id}`}
      className={cx(
        "flex min-w-0 flex-col card rounded-2xl border border-line bg-panel px-4 pb-2 pt-4 sm:px-5 sm:pt-5",
        project.status === "active" && "card-hero",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
            <span
              className={cx(
                "rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider",
                project.scope === "external" ? "bg-chart-2/15 text-chart-2" : "bg-accent/15 text-accent-soft",
              )}
            >
              {SCOPE_LABEL[project.scope]}
            </span>
            <span
              className={cx(
                "rounded-md px-2 py-0.5 text-[11px] font-medium",
                project.status === "done"
                  ? "bg-ok/15 text-ok"
                  : project.status === "paused"
                    ? "bg-warn/15 text-warn"
                    : "bg-raised text-muted",
              )}
            >
              {PROJECT_STATUS_LABEL[project.status]}
            </span>
            {deadline ? (
              <span className={cx("text-xs", deadline.late ? "text-bad-text" : "text-faint")}>{deadline.text}</span>
            ) : null}
          </div>
          <h2 id={`p-${project.id}`} className="min-w-0 break-words font-display text-xl font-bold">
            {project.name}
          </h2>
          {project.client ? <p className="text-sm text-muted">voor {project.client}</p> : null}
        </div>
        <div className="flex shrink-0 items-start">
          {/* Volgorde wijzigen op gsm weggelaten: zo krijgt de projectnaam de volle breedte. */}
          <div className="hidden sm:flex">
            <ProjectMoveButtons
            id={project.id}
            name={project.name}
            isFirst={isFirst}
            isLast={isLast}
            />
          </div>
          <ProjectDeleteButton id={project.id} name={project.name} />
        </div>
      </div>

      {project.description ? (
        <p className="mt-3 line-clamp-3 whitespace-pre-line break-words text-[15px] text-muted">{project.description}</p>
      ) : null}
      {ideaTitle ? (
        <p className="mt-2 text-xs text-faint">
          Uit idee: <span className="text-muted">{ideaTitle}</span>
        </p>
      ) : null}

      <div className="mt-4 rounded-xl bg-raised/50 p-3">
        <ProgressSlider key={project.progress} id={project.id} name={project.name} value={project.progress} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-xl border border-line p-3">
          <p className="text-xs text-muted">Verdiend</p>
          <p className={cx("font-display text-lg font-bold tabular-nums", project.earned_cents > 0 ? "text-ok" : "text-text")}>
            {formatEuro(project.earned_cents)}
          </p>
        </div>
        <div className="rounded-xl border border-line p-3">
          <p className="text-xs text-muted">Verwacht</p>
          <p className="font-display text-lg font-bold tabular-nums">{budget === null ? "—" : formatEuro(budget)}</p>
          {earnedPct !== null ? (
            <>
              <ProgressBar value={earnedPct} className="mt-2 !h-1.5" />
              <p className="mt-1 text-[11px] text-faint">{earnedPct}% ontvangen</p>
            </>
          ) : null}
        </div>
      </div>

      {tasks ? <ProjectTasks projectId={project.id} projectName={project.name} tasks={tasks} /> : null}

      <p className="mt-5 text-xs font-medium uppercase tracking-wider text-faint">Links</p>
      {count === 0 ? (
        <p className="mt-1 pb-3 text-sm text-muted">
          Nog geen links. Voeg hieronder bij Beheren een website, API of document toe.
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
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

      {canGithub
        ? [project.vercel_project_id, ...project.extra_vercel_ids]
            .filter((id): id is string => Boolean(id))
            .map((id) => (
              <Suspense key={id} fallback={<VercelInfoPending />}>
                <VercelInfo projectId={id} />
              </Suspense>
            ))
        : null}

      {canGithub
        ? [project.github_repo, ...project.extra_github_repos]
            .filter((repo): repo is string => Boolean(repo))
            .map((repo) => (
              <Suspense key={repo} fallback={<GithubCommitPending repo={repo} />}>
                <GithubCommit repo={repo} />
              </Suspense>
            ))
        : null}

      <details className="group/manage mt-auto border-t border-line">
        <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1.5 text-sm text-muted hover:text-text [&::-webkit-details-marker]:hidden">
          <IconChevron
            width={16}
            height={16}
            className="transition-transform group-open/manage:rotate-90"
          />
          Beheren
        </summary>
        <div className="space-y-6 pb-5 pt-2">
          <ProjectDetailsForm project={project} />
          <ProjectIncomeForm projectId={project.id} today={today} />
          <ProjectManage
            id={project.id}
            name={project.name}
            githubRepo={project.github_repo}
            canGithub={canGithub}
            vercelId={project.vercel_project_id}
            vercelOptions={vercelOptions}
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
