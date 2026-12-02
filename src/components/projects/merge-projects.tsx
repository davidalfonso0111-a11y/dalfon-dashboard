"use client";

import { useState, useTransition } from "react";
import { mergeProjects } from "@/app/(app)/projecten/actions";
import { cx } from "@/components/ui";

type Option = { id: string; name: string; date: string };

/** Twee of meer projecten samenvoegen tot één, met bevestiging. */
export function MergeProjects({ projects }: { projects: Option[] }) {
  const [selected, setSelected] = useState<string[]>([]);
  const [keep, setKeep] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (projects.length < 2) return null;

  const names = new Map(projects.map((p) => [p.id, p.name]));
  const keepId = keep && selected.includes(keep) ? keep : (selected[0] ?? null);
  const others = selected.filter((id) => id !== keepId);

  function toggle(id: string) {
    setDone(null);
    setError(null);
    setConfirming(false);
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function merge() {
    if (!keepId) return;
    setError(null);
    startTransition(async () => {
      const r = await mergeProjects(keepId, others);
      if (r.ok) {
        setDone(`Samengevoegd tot "${names.get(keepId) ?? "project"}".`);
        setSelected([]);
        setKeep(null);
        setConfirming(false);
      } else setError(r.error);
    });
  }

  return (
    <details className="mb-6 rounded-xl border border-line bg-panel">
      <summary className="cursor-pointer px-4 py-3 text-sm font-medium">Projecten samenvoegen</summary>
      <div className="space-y-4 border-t border-line px-4 py-4">
        <fieldset>
          <legend className="mb-2 text-sm text-muted">1. Vink de projecten aan die één project moeten worden.</legend>
          <ul className="grid gap-1.5 sm:grid-cols-2">
            {projects.map((p) => (
              <li key={p.id}>
                <label className="flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm hover:border-line-strong">
                  <input type="checkbox" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} className="h-4 w-4 accent-accent" />
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <span className="shrink-0 text-xs text-faint">{p.date}</span>
                </label>
              </li>
            ))}
          </ul>
        </fieldset>

        {selected.length >= 2 ? (
          <fieldset>
            <legend className="mb-2 text-sm text-muted">2. Welk project blijft over (met zijn naam)?</legend>
            <div className="flex flex-wrap gap-1.5">
              {selected.map((id) => (
                <label
                  key={id}
                  className={cx(
                    "flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm",
                    id === keepId ? "border-accent bg-accent/10" : "border-line hover:border-line-strong",
                  )}
                >
                  <input
                    type="radio"
                    name="merge-keep"
                    checked={id === keepId}
                    onChange={() => {
                      setKeep(id);
                      setConfirming(false);
                    }}
                    className="accent-accent"
                  />
                  {names.get(id)}
                </label>
              ))}
            </div>
            <p className="mt-2 text-xs text-faint">
              Links, boekhoudregels, Vercel-koppeling, omschrijving, klant, deadline en budget gaan naar dit project. De
              andere projecten worden daarna verwijderd.
            </p>
          </fieldset>
        ) : (
          <p className="text-xs text-faint">Kies minstens twee projecten.</p>
        )}

        {selected.length >= 2 && keepId ? (
          confirming ? (
            <div role="group" aria-label="Samenvoegen bevestigen" className="rounded-lg border border-bad/40 bg-bad/5 p-3">
              <p className="text-sm">
                {others.map((id) => `"${names.get(id)}"`).join(", ")} {others.length === 1 ? "gaat" : "gaan"} op in{" "}
                <strong>&quot;{names.get(keepId)}&quot;</strong> en {others.length === 1 ? "wordt" : "worden"} verwijderd.
                Dit kan niet ongedaan gemaakt worden.
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={pending}
                  onClick={merge}
                  className="h-9 rounded-md border border-bad/50 px-3 text-sm text-bad hover:bg-bad/10 disabled:opacity-60"
                >
                  {pending ? "Bezig…" : "Ja, samenvoegen"}
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="h-9 rounded-md px-3 text-sm text-muted hover:text-text">
                  Nee
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
            >
              Samenvoegen ({selected.length})
            </button>
          )
        ) : null}

        {done ? (
          <p role="status" className="text-sm text-ok">
            {done}
          </p>
        ) : null}
        {error ? (
          <p role="alert" className="text-sm text-bad-text">
            {error}
          </p>
        ) : null}
      </div>
    </details>
  );
}
