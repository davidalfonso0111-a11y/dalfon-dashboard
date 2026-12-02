"use client";

import { useState, useTransition } from "react";
import { deleteLedgerEntry, updateLedgerEntry } from "@/app/(app)/boekhouding/actions";
import { IconPencil, IconTrash } from "@/components/icons";
import { formatDayMonth } from "@/lib/dates";
import { cx } from "@/components/ui";
import { CATEGORY_LABEL, SOURCE_LABEL, centsToSignedInput, formatSignedEuro, type LedgerEntry } from "@/lib/ledger/logic";
import { LedgerFields } from "./ledger-fields";

export function EntryRow({ entry }: { entry: LedgerEntry }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(formData: FormData) {
    formData.set("id", entry.id);
    setError(null);
    startTransition(async () => {
      const result = await updateLedgerEntry(formData);
      if (result.ok) setEditing(false);
      else setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteLedgerEntry(entry.id);
      if (!result.ok) setError(result.error);
    });
  }

  if (editing) {
    return (
      <li className="rounded-xl border border-line-strong bg-raised p-3">
        <form action={save} className="space-y-3">
          <LedgerFields
            idPrefix={`entry-${entry.id}`}
            date={entry.entry_date}
            amount={centsToSignedInput(entry.amount_cents)}
            category={entry.category}
            source={entry.source}
            description={entry.description}
            projectId={entry.project_id}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              {pending ? "Bezig…" : "Opslaan"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="h-10 rounded-lg px-3 text-sm text-muted hover:bg-panel hover:text-text"
            >
              Annuleren
            </button>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-bad-text">
              {error}
            </p>
          ) : null}
        </form>
      </li>
    );
  }

  return (
    <li className={cx("rounded-lg px-1 py-2", pending && "opacity-60")}>
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="break-words text-[15px]">{entry.description}</p>
          <p className="text-xs text-faint">
            {formatDayMonth(entry.entry_date)} · {SOURCE_LABEL[entry.source]} · {CATEGORY_LABEL[entry.category]}
            {entry.project_name ? ` · ${entry.project_name}${entry.project_id ? "" : " (verwijderd)"}` : ""}
          </p>
        </div>
        <p
          className={cx(
            "shrink-0 text-right text-[15px] font-semibold tabular-nums",
            entry.amount_cents > 0 ? "text-ok" : "text-text",
          )}
        >
          {formatSignedEuro(entry.amount_cents)}
        </p>
        <button
          type="button"
          onClick={() => setEditing(true)}
          aria-label={`Bewerk: ${entry.description}`}
          title="Bewerken"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-text"
        >
          <IconPencil width={16} height={16} />
        </button>
        {confirming ? null : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={`Verwijder: ${entry.description}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad"
          >
            <IconTrash width={16} height={16} />
          </button>
        )}
      </div>
      {confirming ? (
        <div className="mt-1 flex flex-wrap items-center justify-end gap-1">
          <span className="text-[13px] text-muted">Verwijderen?</span>
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="h-8 rounded-md border border-bad/50 px-3 text-[13px] text-bad hover:bg-bad/10"
          >
            Ja
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="h-8 rounded-md px-3 text-[13px] text-muted hover:bg-raised"
          >
            Nee
          </button>
        </div>
      ) : null}
      {error ? (
        <p role="alert" className="mt-1 text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </li>
  );
}
