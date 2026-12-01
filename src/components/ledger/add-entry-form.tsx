"use client";

import { useState, useTransition } from "react";
import { createLedgerEntry } from "@/app/(app)/boekhouding/actions";
import { LedgerFields } from "./ledger-fields";

export function AddEntryForm({ month }: { month: string }) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [lastMonth, setLastMonth] = useState(month);
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setError(null);
    setSaved(false);
    const chosen = String(formData.get("month") ?? month);
    startTransition(async () => {
      const result = await createLedgerEntry(formData);
      if (result.ok) {
        // Zelfde maand houden, zodat je snel meerdere regels van één maand ingeeft.
        setLastMonth(chosen);
        setFormKey((k) => k + 1);
        setSaved(true);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <details className="rounded-xl border border-line bg-panel" open>
      <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
        Regel toevoegen
      </summary>
      <form key={formKey} action={submit} className="space-y-3 border-t border-line p-4">
        <LedgerFields idPrefix="new-entry" month={lastMonth} />
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
          >
            {pending ? "Bezig…" : "Toevoegen"}
          </button>
          {saved ? (
            <span role="status" className="text-sm text-ok">
              Toegevoegd.
            </span>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="text-sm text-bad-text">
            {error}
          </p>
        ) : null}
      </form>
    </details>
  );
}
