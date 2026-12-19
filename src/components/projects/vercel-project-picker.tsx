"use client";

import { useMemo, useState, useTransition } from "react";
import { startProjectFromVercel } from "@/app/(app)/projecten/actions";
import { IconSearch } from "@/components/icons";
import { cx } from "@/components/ui";
import { fieldClass } from "@/components/trading/trade-form";
import type { VercelChoice } from "./idea-picker";

/**
 * Los project toevoegen rechtstreeks uit Vercel, zonder idee.
 * Toont alleen Vercel-projecten die nog niet aan een project hangen (dubbels kunnen niet).
 */
export function VercelProjectPicker({ vercel, vercelNote }: { vercel: VercelChoice[] | null; vercelNote: string | null }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [scope, setScope] = useState<"internal" | "external">("internal");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (vercel ?? []).filter((v) => !q || v.name.toLowerCase().includes(q) || (v.url ?? "").toLowerCase().includes(q));
  }, [vercel, query]);

  const selected = vercel?.find((v) => v.id === selectedId) ?? null;

  function add() {
    if (!selected) {
      setError("Kies welk Vercel-project je wilt toevoegen.");
      return;
    }
    setError(null);
    const name = selected.name;
    startTransition(async () => {
      const result = await startProjectFromVercel(selected.id, scope);
      if (result.ok) {
        setDone(`"${name}" staat nu bij je projecten.`);
        setSelectedId("");
        setQuery("");
        setOpen(false);
      } else setError(result.error);
    });
  }

  const pill = (active: boolean) =>
    cx("h-8 rounded-md px-3 text-sm font-medium", active ? "bg-accent text-accent-ink" : "text-muted hover:text-text");

  if (!open) {
    return (
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-expanded={false}
          onClick={() => {
            setOpen(true);
            setDone(null);
          }}
          className="h-10 rounded-lg border border-line-strong bg-raised px-4 text-sm font-semibold hover:border-muted"
        >
          + Los project uit Vercel
        </button>
        {done ? (
          <p role="status" className="text-sm text-ok">
            {done}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-3 card rounded-2xl border border-accent/50 bg-accent/5 p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-base font-bold">Los project uit Vercel</h3>
        <p className="text-xs text-faint">Zonder idee. Naam, GitHub-repo en website komen uit Vercel.</p>
      </div>

      {!vercel ? (
        <p className="text-sm text-muted">{vercelNote ?? "Vercel is niet bereikbaar."}</p>
      ) : vercel.length === 0 ? (
        <p className="text-sm text-muted">Al je Vercel-projecten hangen al aan een project. Er is niets meer om toe te voegen.</p>
      ) : (
        <>
          <div className="relative max-w-md">
            <label htmlFor="vercel-los-zoek" className="sr-only">
              Zoek een Vercel-project
            </label>
            <IconSearch width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input
              id="vercel-los-zoek"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Zoek in ${vercel.length} Vercel-projecten`}
              autoComplete="off"
              maxLength={100}
              className={cx(fieldClass, "h-10 w-full pl-9 text-sm")}
            />
          </div>

          <ul aria-label="Vercel-projecten zonder project" role="radiogroup" className="max-h-64 space-y-1 overflow-y-auto">
            {shown.length === 0 ? (
              <li className="px-2.5 py-3 text-sm text-faint">Geen Vercel-projecten gevonden.</li>
            ) : (
              shown.map((v) => {
                const on = v.id === selectedId;
                return (
                  <li key={v.id}>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => setSelectedId(v.id)}
                      className={cx(
                        "flex w-full items-center gap-3 rounded-lg border px-3 py-2 text-left",
                        on ? "border-accent bg-accent/15" : "border-transparent hover:bg-raised",
                      )}
                    >
                      <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium">{v.name}</span>
                      {v.url ? <span className="hidden truncate text-xs text-faint sm:inline">{v.url.replace(/^https:\/\//, "")}</span> : null}
                    </button>
                  </li>
                );
              })
            )}
          </ul>

          <div className="inline-flex gap-1 rounded-lg border border-line bg-ink/40 p-1" role="radiogroup" aria-label="Intern of extern">
            <button type="button" role="radio" aria-checked={scope === "internal"} onClick={() => setScope("internal")} className={pill(scope === "internal")}>
              Intern
            </button>
            <button type="button" role="radio" aria-checked={scope === "external"} onClick={() => setScope("external")} className={pill(scope === "external")}>
              Extern
            </button>
          </div>
        </>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending || !vercel || vercel.length === 0 || !selected}
          onClick={add}
          className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
        >
          {pending ? "Bezig…" : selected ? `"${selected.name}" toevoegen` : "Project toevoegen"}
        </button>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setError(null);
          }}
          className="h-10 rounded-lg px-3 text-sm text-muted hover:text-text"
        >
          Sluiten
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
