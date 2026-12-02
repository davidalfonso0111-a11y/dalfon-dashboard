"use client";

import { useState, useTransition } from "react";
import { startProjectFromIdea } from "@/app/(app)/projecten/actions";
import { IconBulb } from "@/components/icons";
import { cx } from "@/components/ui";

export type VercelChoice = { id: string; name: string; url: string | null };

/**
 * Een idee uit Ideeën, voorgesteld als project. Klik erop en kies:
 * importeren uit Vercel (naam blijft die van het idee) of starten zonder Vercel.
 * vercel = null: Vercel niet beschikbaar (geen beheerder of geen token).
 */
export function SuggestedIdea({
  id,
  title,
  body,
  vercel = null,
  vercelNote = null,
  initiallyOpen = false,
}: {
  id: string;
  title: string;
  body: string | null;
  vercel?: VercelChoice[] | null;
  /** Uitleg als Vercel (nog) niet werkt. */
  vercelNote?: string | null;
  initiallyOpen?: boolean;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const [mode, setMode] = useState<"vercel" | "zonder">(vercel && vercel.length > 0 ? "vercel" : "zonder");
  const [scope, setScope] = useState<"internal" | "external">("internal");
  const [vercelId, setVercelId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const canVercel = !!vercel && vercel.length > 0;

  function start() {
    setError(null);
    if (mode === "vercel" && !vercelId) {
      setError("Kies welk Vercel-project je wilt importeren.");
      return;
    }
    startTransition(async () => {
      const result = await startProjectFromIdea(id, scope, mode === "vercel" ? vercelId : "");
      if (!result.ok) setError(result.error);
    });
  }

  const pill = (active: boolean) =>
    cx("h-8 rounded-md px-3 text-sm font-medium", active ? "bg-accent text-accent-ink" : "text-muted hover:text-text");

  return (
    <li
      id={`idee-${id}`}
      className={cx(
        "flex min-w-0 flex-col rounded-2xl border bg-panel/60 p-4",
        open ? "border-accent/60 sm:col-span-2 xl:col-span-3" : "border-dashed border-line-strong",
      )}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex items-start gap-2.5 text-left"
      >
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent-soft">
          <IconBulb width={16} height={16} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block break-words font-medium">{title}</span>
          {body ? <span className="mt-1 line-clamp-2 block break-words text-sm text-muted">{body}</span> : null}
          {!open ? <span className="mt-2 block text-sm font-medium text-accent-soft">Start project →</span> : null}
        </span>
      </button>

      {open ? (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex gap-1 rounded-lg border border-line bg-ink/40 p-1" role="radiogroup" aria-label="Hoe start je dit project?">
              <button type="button" role="radio" aria-checked={mode === "vercel"} onClick={() => setMode("vercel")} className={pill(mode === "vercel")}>
                Importeren uit Vercel
              </button>
              <button type="button" role="radio" aria-checked={mode === "zonder"} onClick={() => setMode("zonder")} className={pill(mode === "zonder")}>
                Zonder Vercel
              </button>
            </div>
            <div className="flex gap-1 rounded-lg border border-line bg-ink/40 p-1" role="radiogroup" aria-label="Intern of extern">
              <button type="button" role="radio" aria-checked={scope === "internal"} onClick={() => setScope("internal")} className={pill(scope === "internal")}>
                Intern
              </button>
              <button type="button" role="radio" aria-checked={scope === "external"} onClick={() => setScope("external")} className={pill(scope === "external")}>
                Extern
              </button>
            </div>
          </div>

          {mode === "vercel" ? (
            canVercel ? (
              <div>
                <label htmlFor={`vercel-pick-${id}`} className="mb-1 block text-xs text-muted">
                  Welk Vercel-project hoort bij dit idee?
                </label>
                <select
                  id={`vercel-pick-${id}`}
                  value={vercelId}
                  onChange={(e) => setVercelId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-line bg-ink px-2 text-sm text-text"
                >
                  <option value="">Kies een project…</option>
                  {vercel!.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name}
                      {v.url ? ` · ${v.url.replace(/^https:\/\//, "")}` : ""}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-faint">De naam blijft die van je idee. GitHub-repo, website en deploys komen uit Vercel.</p>
              </div>
            ) : (
              <p className="text-sm text-muted">
                {vercelNote ?? "Er zijn geen Vercel-projecten meer om te koppelen."} Je kunt het project ook zonder Vercel starten en
                later koppelen bij Beheren.
              </p>
            )
          ) : (
            <p className="text-sm text-muted">Het project krijgt de naam en omschrijving van je idee. Vercel koppelen kan later bij Beheren.</p>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={pending || (mode === "vercel" && !canVercel)}
              onClick={start}
              className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50"
            >
              {pending ? "Bezig…" : mode === "vercel" ? "Importeren en starten" : "Project starten"}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-lg px-3 text-sm text-muted hover:text-text">
              Annuleren
            </button>
          </div>
          {error ? (
            <p role="alert" className="text-sm text-bad-text">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}
