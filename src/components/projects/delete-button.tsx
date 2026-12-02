"use client";

import { useState, useTransition } from "react";
import { deleteProject } from "@/app/(app)/projecten/actions";
import { IconTrash } from "@/components/icons";

/** Prullenbak in de kop van de projectkaart, met bevestiging. */
export function ProjectDeleteButton({ id, name }: { id: string; name: string }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        aria-label={`Verwijder project ${name}`}
        title="Project verwijderen"
        className="flex h-9 w-9 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad"
      >
        <IconTrash width={17} height={17} />
      </button>
    );
  }

  return (
    <div role="group" aria-label={`Project ${name} verwijderen?`} className="flex flex-col items-end gap-1">
      <span className="text-xs text-muted">Verwijderen?</span>
      <span className="max-w-[14rem] text-right text-[11px] leading-snug text-faint">
        Inkomsten en kosten blijven in Boekhouding en Financiën.
      </span>
      <span className="flex items-center gap-1">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              setError(null);
              const r = await deleteProject(id);
              if (!r.ok) setError(r.error);
            })
          }
          className="h-8 rounded-md border border-bad/50 px-2.5 text-[13px] text-bad hover:bg-bad/10 disabled:opacity-60"
        >
          {pending ? "Bezig…" : "Ja"}
        </button>
        <button
          type="button"
          onClick={() => setConfirming(false)}
          className="h-8 rounded-md px-2.5 text-[13px] text-muted hover:text-text"
        >
          Nee
        </button>
      </span>
      {error ? (
        <p role="alert" className="text-xs text-bad-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
