"use client";

import { useState, useTransition } from "react";
import { savePortfolioText } from "@/app/(app)/projecten/actions";

/** De uitleg op een portfoliokaart: voorstel van het dashboard of je eigen tekst, aan te passen. */
export function PortfolioText({ id, text, suggestion, custom }: { id: string; text: string; suggestion: string; custom: boolean }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(text);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(next: string) {
    setError(null);
    startTransition(async () => {
      const r = await savePortfolioText(id, next);
      if (r.ok) setEditing(false);
      else setError(r.error);
    });
  }

  if (!editing) {
    return (
      <div>
        <p className="whitespace-pre-line text-[15px] leading-relaxed text-text">{text}</p>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
          {!custom ? <span className="text-faint">Voorstel van het dashboard</span> : null}
          <button
            type="button"
            onClick={() => {
              setValue(text);
              setEditing(true);
            }}
            className="text-accent-soft hover:underline"
          >
            Uitleg aanpassen
          </button>
        </div>
      </div>
    );
  }

  const field = `portfolio-${id}`;
  return (
    <div className="space-y-2">
      <label htmlFor={field} className="sr-only">
        Uitleg voor je portfolio
      </label>
      <textarea
        id={field}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={6}
        maxLength={4000}
        autoFocus
        className="w-full rounded-lg border border-line bg-raised px-3 py-2 text-[15px] leading-relaxed focus:border-accent focus:outline-none"
      />
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => save(value)}
          className="h-9 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Bezig…" : "Opslaan"}
        </button>
        <button type="button" onClick={() => setValue(suggestion)} className="h-9 rounded-lg px-3 text-sm text-muted hover:text-text">
          Voorstel opnieuw invullen
        </button>
        <button type="button" onClick={() => setEditing(false)} className="h-9 rounded-lg px-3 text-sm text-muted hover:text-text">
          Annuleren
        </button>
        <span className="ml-auto text-xs tabular-nums text-faint">{value.length}/4000</span>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
