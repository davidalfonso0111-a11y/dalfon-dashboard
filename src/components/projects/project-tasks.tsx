"use client";

import { useRef, useState, useTransition } from "react";
import { createTask, deleteTask, setTaskDone } from "@/app/(app)/taken/actions";
import { IconCheck, IconPlus, IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import type { Task } from "@/lib/tasks/logic";

/** Taken van één project: toevoegen, afvinken en verwijderen (zelfde acties als bij Taken). */
export function ProjectTasks({ projectId, projectName, tasks }: { projectId: string; projectName: string; tasks: Task[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const open = tasks.filter((t) => !t.completed_at);
  const done = tasks.filter((t) => t.completed_at);

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) after?.();
      else setError(result.error);
    });
  }

  function add(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    if (!String(fd.get("title") ?? "").trim()) return;
    fd.set("projectId", projectId);
    fd.set("dueDate", "");
    run(() => createTask(null, fd), () => formRef.current?.reset());
  }

  return (
    <div className={cx("mt-5", pending && "opacity-80")}>
      <p className="text-xs font-medium uppercase tracking-wider text-faint">
        Taken <span className="font-mono normal-case tracking-normal">{open.length} open</span>
      </p>
      {tasks.length > 0 ? (
        <ul className="mt-1 divide-y divide-line">
          {[...open, ...done].map((t) => {
            const isDone = Boolean(t.completed_at);
            return (
              <li key={t.id} className="group flex min-h-11 items-center gap-3 py-1.5">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isDone}
                  aria-label={isDone ? `Markeer "${t.title}" als open` : `Vink "${t.title}" af`}
                  disabled={pending}
                  onClick={() => run(() => setTaskDone(t.id, !isDone))}
                  className={cx(
                    "flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors",
                    isDone
                      ? "border-ok bg-ok text-white animate-[check-pop_0.35s_cubic-bezier(0.3,1.6,0.5,1)]"
                      : "border-line-strong text-transparent hover:border-ok hover:text-ok/60",
                  )}
                >
                  <IconCheck width={14} height={14} strokeWidth={2.5} />
                </button>
                <span className={cx("min-w-0 flex-1 break-words text-[14.5px]", isDone && "text-muted line-through decoration-faint")}>
                  {t.title}
                </span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => deleteTask(t.id))}
                  aria-label={`Verwijder taak "${t.title}"`}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-faint opacity-100 hover:bg-raised hover:text-bad sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                >
                  <IconTrash width={16} height={16} />
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-1 text-sm text-muted">Nog geen taken voor dit project.</p>
      )}
      <form ref={formRef} onSubmit={add} className="mt-2 flex items-center gap-2">
        <label htmlFor={`task-${projectId}`} className="sr-only">
          Nieuwe taak voor {projectName}
        </label>
        <input
          id={`task-${projectId}`}
          name="title"
          type="text"
          maxLength={200}
          autoComplete="off"
          placeholder="Nieuwe taak…"
          className="h-11 min-w-0 flex-1 rounded-lg border border-line-strong bg-ink px-3.5 text-[15px] placeholder:text-faint md:h-10"
        />
        <button
          type="submit"
          disabled={pending}
          aria-label="Taak toevoegen"
          className="press flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-ink hover:bg-accent-hover md:h-10 md:w-10"
        >
          <IconPlus width={18} height={18} />
        </button>
      </form>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
