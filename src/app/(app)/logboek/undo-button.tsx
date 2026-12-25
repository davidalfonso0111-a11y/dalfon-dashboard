"use client";

import { useState, useTransition } from "react";
import { undoChange } from "./actions";

export function UndoButton({ id }: { id: number }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="shrink-0 text-right">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm("Deze wijziging terugdraaien?")) return;
          startTransition(async () => {
            const result = await undoChange(id);
            setError(result.ok ? null : result.error);
          });
        }}
        className="h-9 rounded-lg border border-line px-3 text-sm text-muted hover:border-line-strong hover:text-text disabled:opacity-60"
      >
        {pending ? "Bezig…" : "Terugdraaien"}
      </button>
      {error ? (
        <p role="alert" className="mt-1 max-w-48 text-xs text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
