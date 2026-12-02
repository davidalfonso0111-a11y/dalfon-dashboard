"use client";

import { useState, useTransition } from "react";
import { importVercelProject } from "@/app/(app)/projecten/actions";

type Item = { id: string; name: string; productionUrl: string | null; repo: string | null; framework: string | null };

/** Vercel-projecten die nog niet in je dashboard staan, met één klik importeren. */
export function VercelImportList({ items }: { items: Item[] }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  return (
    <>
      <ul className="divide-y divide-line">
        {items.map((p) => (
          <li key={p.id} className="flex items-center gap-3 py-2.5">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">
                {p.name}
                {p.framework ? <span className="ml-2 text-xs font-normal text-faint">{p.framework}</span> : null}
              </span>
              <span className="block truncate text-xs text-muted">
                {[p.productionUrl?.replace(/^https:\/\//, ""), p.repo].filter(Boolean).join(" · ") || "geen domein of repo"}
              </span>
            </span>
            <button
              type="button"
              disabled={busy !== null}
              onClick={() => {
                setError(null);
                setBusy(p.id);
                startTransition(async () => {
                  const r = await importVercelProject(p.id);
                  setBusy(null);
                  if (!r.ok) setError(r.error);
                });
              }}
              className="h-9 shrink-0 rounded-lg bg-accent px-3 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              {busy === p.id ? "Bezig…" : "Importeer"}
            </button>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </>
  );
}
