"use client";

import { useRef, useState, useTransition } from "react";
import { createTask } from "@/app/(app)/taken/actions";
import { IconPlus } from "@/components/icons";
import { cx } from "@/components/ui";
import { TaskOptions } from "./task-options";

export function AddTaskForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (!String(formData.get("title") ?? "").trim()) {
      titleRef.current?.focus();
      return;
    }
    startTransition(async () => {
      const result = await createTask(null, formData);
      if (result.ok) {
        formRef.current?.reset();
        setError(null);
        titleRef.current?.focus();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div>
      <form
        ref={formRef}
        onSubmit={onSubmit}
        className={cx(
          "flex flex-wrap items-center gap-2 card rounded-2xl border border-line bg-panel p-2 transition-colors focus-within:border-line-strong",
          pending && "opacity-80",
        )}
      >
        <label htmlFor="new-task-title" className="sr-only">
          Nieuwe taak
        </label>
        <input
          ref={titleRef}
          id="new-task-title"
          name="title"
          type="text"
          maxLength={200}
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder="Nieuwe taak…"
          className="h-10 min-w-0 flex-1 basis-48 bg-transparent px-2 text-[15px] text-text placeholder:text-faint focus:outline-none"
        />
        <label htmlFor="new-task-date" className="sr-only">
          Deadline (optioneel)
        </label>
        <input
          id="new-task-date"
          name="dueDate"
          type="date"
          className="h-10 flex-1 rounded-lg border border-line bg-ink px-2 text-sm text-muted focus:border-accent focus:outline-none sm:flex-none"
          aria-describedby="new-task-date-hint"
        />
        <span id="new-task-date-hint" className="sr-only">
          Laat leeg voor een taak zonder datum
        </span>
        <TaskOptions id="new-task" />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
        >
          <IconPlus width={18} height={18} />
          Toevoegen
        </button>
      </form>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
