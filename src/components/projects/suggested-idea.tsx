"use client";

import { useState, useTransition } from "react";
import { startProjectFromIdea } from "@/app/(app)/projecten/actions";
import { IconBulb } from "@/components/icons";

/** Een idee uit Ideeën, voorgesteld als project. Eén klik maakt er een project van. */
export function SuggestedIdea({ id, title, body }: { id: string; title: string; body: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function start(scope: "internal" | "external") {
    setError(null);
    startTransition(async () => {
      const result = await startProjectFromIdea(id, scope);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <li className="flex min-w-0 flex-col rounded-2xl border border-dashed border-line-strong bg-panel/60 p-4">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent-soft">
          <IconBulb width={16} height={16} />
        </span>
        <div className="min-w-0">
          <p className="break-words font-medium">{title}</p>
          {body ? <p className="mt-1 line-clamp-2 break-words text-sm text-muted">{body}</p> : null}
        </div>
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <button
          type="button"
          disabled={pending}
          onClick={() => start("internal")}
          className="h-9 rounded-lg bg-accent px-3 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Bezig…" : "Start intern project"}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => start("external")}
          className="h-9 rounded-lg border border-line-strong px-3 text-sm font-medium text-text hover:bg-raised disabled:opacity-60"
        >
          Extern project
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </li>
  );
}
