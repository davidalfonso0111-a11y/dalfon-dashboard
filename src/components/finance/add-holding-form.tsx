"use client";

import { useState, useTransition } from "react";
import { createHolding } from "@/app/(app)/financien/actions";
import { HoldingFields } from "./holding-fields";
import type { HoldingKind } from "@/lib/finance/logic";

export function AddHoldingForm({
  kind,
  title = "Rekening of BTC toevoegen",
  idPrefix = "new-holding",
}: { kind?: HoldingKind; title?: string; idPrefix?: string } = {}) {
  const [error, setError] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await createHolding(formData);
      if (result.ok) setFormKey((k) => k + 1);
      else setError(result.error);
    });
  }

  return (
    <details className="card rounded-2xl border border-line bg-panel">
      <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
        {title}
      </summary>
      <form key={formKey} action={submit} className="space-y-3 border-t border-line p-4">
        <HoldingFields idPrefix={idPrefix} kind={kind} />
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Bezig…" : "Toevoegen"}
        </button>
        {error ? (
          <p role="alert" className="text-sm text-bad-text">
            {error}
          </p>
        ) : null}
      </form>
    </details>
  );
}
