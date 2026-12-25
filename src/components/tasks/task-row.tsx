"use client";

import { useState, useTransition } from "react";
import {
  addSubtask,
  deleteTask,
  setTaskDone,
  updateTask,
} from "@/app/(app)/taken/actions";
import { IconCheck, IconPencil, IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { dueLabel, PRIORITY_LABEL, REPEAT_LABEL, type DueTone, type Task } from "@/lib/tasks/logic";
import { TaskOptions } from "./task-options";
import { formatDateTime } from "@/lib/dates";

const toneClass: Record<DueTone, string> = {
  overdue: "text-bad",
  today: "text-warn",
  soon: "text-text/80",
  later: "text-muted",
};

/** Subtaken onder een taak, met een veld om er een bij te zetten. */
function Subtasks({ task, today }: { task: Task; today: string }) {
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const subs = task.subtasks ?? [];

  function add(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const title = String(new FormData(form).get("title") ?? "").trim();
    if (!title) return;
    startTransition(async () => {
      const result = await addSubtask(task.id, title);
      if (result.ok) {
        form.reset();
        setError(null);
      } else setError(result.error);
    });
  }

  return (
    <div className="mt-1">
      {subs.length > 0 ? (
        <>
          <p className="text-xs text-faint">
            {subs.filter((s) => s.completed_at).length} van {subs.length} subtaken klaar
          </p>
          <ul>
            {subs.map((s) => (
              <TaskRow key={`${s.id}-${s.completed_at ?? "open"}`} task={s} today={today} />
            ))}
          </ul>
        </>
      ) : null}
      {adding ? (
        <form onSubmit={add} className="mt-1 flex gap-2">
          <input
            name="title"
            aria-label={`Nieuwe subtaak bij ${task.title}`}
            placeholder="Subtaak…"
            maxLength={200}
            autoFocus
            autoComplete="off"
            className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-ink px-3 text-sm focus:border-accent focus:outline-none"
          />
          <button type="submit" disabled={pending} className="h-9 rounded-lg bg-accent px-3 text-sm font-semibold text-accent-ink disabled:opacity-60">
            Voeg toe
          </button>
          <button type="button" onClick={() => setAdding(false)} className="h-9 rounded-lg px-2 text-sm text-muted">
            Klaar
          </button>
        </form>
      ) : (
        <button type="button" onClick={() => setAdding(true)} className="text-xs text-muted hover:text-text">
          + Subtaak
        </button>
      )}
      {error ? <p className="mt-1 text-sm text-bad">{error}</p> : null}
    </div>
  );
}

export function TaskRow({ task, today }: { task: Task; today: string }) {
  const [done, setDone] = useState(Boolean(task.completed_at));
  const [mode, setMode] = useState<"view" | "edit" | "confirm-delete">("view");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !done;
    setDone(next);
    setError(null);
    startTransition(async () => {
      const result = await setTaskDone(task.id, next);
      if (!result.ok) {
        setDone(!next);
        setError(result.error);
      }
    });
  }

  function save(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await updateTask(
        task.id,
        String(formData.get("title") ?? ""),
        String(formData.get("dueDate") ?? ""),
        String(formData.get("priority") ?? ""),
        String(formData.get("repeat") ?? ""),
      );
      if (result.ok) setMode("view");
      else setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteTask(task.id);
      if (!result.ok) {
        setError(result.error);
        setMode("view");
      }
    });
  }

  if (mode === "edit") {
    return (
      <li className="rounded-xl border border-line-strong bg-raised p-3">
        <form
          action={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") setMode("view");
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <label htmlFor={`title-${task.id}`} className="sr-only">
            Titel
          </label>
          <input
            id={`title-${task.id}`}
            name="title"
            defaultValue={task.title}
            maxLength={200}
            required
            autoFocus
            className="h-10 min-w-0 flex-1 basis-48 rounded-lg border border-line bg-ink px-3 text-[15px] focus:border-accent focus:outline-none"
          />
          <label htmlFor={`due-${task.id}`} className="sr-only">
            Deadline
          </label>
          <input
            id={`due-${task.id}`}
            name="dueDate"
            type="date"
            defaultValue={task.due_date ?? ""}
            className="h-10 rounded-lg border border-line bg-ink px-2 text-sm text-muted focus:border-accent focus:outline-none"
          />
          <TaskOptions id={`edit-${task.id}`} priority={task.priority} repeat={task.parent_id ? undefined : task.repeat} withRepeat={!task.parent_id} />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink disabled:opacity-60"
            >
              Opslaan
            </button>
            <button
              type="button"
              onClick={() => setMode("view")}
              className="h-10 rounded-lg px-3 text-sm text-muted hover:bg-panel hover:text-text"
            >
              Annuleren
            </button>
          </div>
        </form>
        {error ? <p className="mt-2 text-sm text-bad">{error}</p> : null}
      </li>
    );
  }

  const label = task.due_date ? dueLabel(task.due_date, today) : null;

  return (
    <li
      className={cx(
        "group flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-panel",
        pending && "opacity-70",
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={done}
        aria-label={done ? `Markeer "${task.title}" als open` : `Vink "${task.title}" af`}
        onClick={toggle}
        disabled={pending}
        className={cx(
          "mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors",
          done
            ? "border-ok bg-ok text-white animate-[check-pop_0.35s_cubic-bezier(0.3,1.6,0.5,1)]"
            : "border-line-strong text-transparent hover:border-ok hover:text-ok/60",
        )}
      >
        <IconCheck width={14} height={14} strokeWidth={2.5} />
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={cx(
            "break-words text-[15px] leading-snug",
            done && "text-muted line-through decoration-faint",
          )}
        >
          {task.title}
        </p>
        {done && task.completed_at ? (
          <p className="mt-0.5 text-xs text-faint">
            Afgevinkt {formatDateTime(task.completed_at)}
          </p>
        ) : label ? (
          <p className={cx("mt-0.5 text-[13px]", toneClass[label.tone])}>
            {label.text}
          </p>
        ) : null}
        {task.priority || task.repeat ? (
          <p className="mt-0.5 flex gap-2 text-xs text-muted">
            {task.priority ? (
              <span className={task.priority === "hoog" ? "font-semibold text-bad" : undefined}>
                Prioriteit {PRIORITY_LABEL[task.priority].toLowerCase()}
              </span>
            ) : null}
            {task.repeat ? <span>↻ {REPEAT_LABEL[task.repeat]}</span> : null}
          </p>
        ) : null}
        {error ? <p className="mt-1 text-sm text-bad">{error}</p> : null}
        {!task.parent_id && !done ? <Subtasks task={task} today={today} /> : null}
      </div>

      {mode === "confirm-delete" ? (
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="h-8 rounded-md border border-bad/50 px-2.5 text-[13px] text-bad hover:bg-bad/10"
          >
            Verwijderen
          </button>
          <button
            type="button"
            onClick={() => setMode("view")}
            className="h-8 rounded-md px-2.5 text-[13px] text-muted hover:text-text"
          >
            Nee
          </button>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-0.5 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          {!done ? (
            <button
              type="button"
              onClick={() => setMode("edit")}
              aria-label={`Bewerk "${task.title}"`}
              className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-text"
            >
              <IconPencil width={17} height={17} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setMode("confirm-delete")}
            aria-label={`Verwijder "${task.title}"`}
            className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad"
          >
            <IconTrash width={17} height={17} />
          </button>
        </div>
      )}
    </li>
  );
}
