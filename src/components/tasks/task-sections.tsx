import type { Task, TaskGroups } from "@/lib/tasks/logic";
import { openCount } from "@/lib/tasks/logic";
import { cx } from "@/components/ui";
import { IconChevron } from "@/components/icons";
import { TaskRow } from "./task-row";

function Section({
  title,
  tasks,
  today,
  accent,
}: {
  title: string;
  tasks: Task[];
  today: string;
  accent?: "bad" | "warn";
}) {
  if (tasks.length === 0) return null;
  return (
    <section aria-label={title} className="space-y-1">
      <h2
        className={cx(
          "flex items-baseline gap-2 px-2 text-sm font-semibold",
          accent === "bad" ? "text-bad" : accent === "warn" ? "text-warn" : "text-muted",
        )}
      >
        {title}
        <span className="font-normal text-faint">{tasks.length}</span>
      </h2>
      <ul>
        {tasks.map((t) => (
          <TaskRow key={t.id} task={t} today={today} />
        ))}
      </ul>
    </section>
  );
}

export function TaskSections({
  groups,
  today,
  showCompleted = false,
  emptyText = "Geen openstaande taken. Voeg er hierboven een toe.",
}: {
  groups: TaskGroups;
  today: string;
  showCompleted?: boolean;
  emptyText?: string;
}) {
  const open = openCount(groups);

  return (
    <div className="space-y-7">
      {open === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted">
          {emptyText}
        </p>
      ) : null}
      <Section title="Achterstallig" tasks={groups.overdue} today={today} accent="bad" />
      <Section title="Vandaag" tasks={groups.today} today={today} accent="warn" />
      <Section title="Binnenkort" tasks={groups.upcoming} today={today} />
      <Section title="Zonder datum" tasks={groups.someday} today={today} />

      {showCompleted && groups.completed.length > 0 ? (
        <details className="group/done">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 px-2 text-sm font-semibold text-muted hover:text-text [&::-webkit-details-marker]:hidden">
            <IconChevron
              width={16}
              height={16}
              className="transition-transform group-open/done:rotate-90"
            />
            Voltooid
            <span className="font-normal text-faint">{groups.completed.length}</span>
          </summary>
          <ul className="mt-1">
            {groups.completed.map((t) => (
              <TaskRow key={t.id} task={t} today={today} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
