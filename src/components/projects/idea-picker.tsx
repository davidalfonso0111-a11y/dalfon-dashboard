"use client";

import { useMemo, useState, useTransition } from "react";
import { startProjectFromIdea } from "@/app/(app)/projecten/actions";
import { setIdeaStatus, updateIdea } from "@/app/(app)/ideeen/actions";
import { IconSearch } from "@/components/icons";
import { cx } from "@/components/ui";
import { fieldClass } from "@/components/trading/trade-form";

export type VercelChoice = { id: string; name: string; url: string | null };

export type PickerIdea = {
  id: string;
  title: string;
  body: string | null;
  status: string;
  hasImage: boolean;
  /** Korte datum, bv. "12 dec". */
  date: string;
};

type Filter = "all" | "new" | "developed";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "Alle" },
  { id: "new", label: "Nieuw" },
  { id: "developed", label: "Uitgewerkt" },
];

/**
 * Alle ideeën die nog geen project zijn, in een scrollbare lijst (gsm: horizontale balk).
 * Klik op een naam: rechts (gsm: eronder) verschijnt de info met de acties.
 */
export function IdeaPicker({
  ideas,
  vercel = null,
  vercelNote = null,
  initialId = null,
}: {
  ideas: PickerIdea[];
  vercel?: VercelChoice[] | null;
  vercelNote?: string | null;
  initialId?: string | null;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(initialId);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ideas.filter(
      (i) =>
        (filter === "all" || (filter === "new" ? i.status !== "developed" : i.status === "developed")) &&
        (!q || i.title.toLowerCase().includes(q) || (i.body ?? "").toLowerCase().includes(q)),
    );
  }, [ideas, filter, query]);

  // Na omzetten of schrappen verdwijnt het idee: dan het eerste van de lijst tonen.
  const selected = ideas.find((i) => i.id === selectedId) ?? shown[0] ?? ideas[0] ?? null;

  return (
    <div className="grid overflow-hidden card rounded-2xl border border-line bg-panel md:h-[560px] md:grid-cols-[300px_minmax(0,1fr)]">
      <div className="flex min-h-0 min-w-0 flex-col border-b border-line md:border-b-0 md:border-r">
        <div className="px-3.5 pb-2 pt-3.5">
          <label htmlFor="idee-zoek" className="sr-only">
            Zoek in je ideeën
          </label>
          <div className="relative">
            <IconSearch width={16} height={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input
              id="idee-zoek"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Zoek in je ideeën"
              autoComplete="off"
              maxLength={100}
              className={cx(fieldClass, "h-10 w-full pl-9 text-sm")}
            />
          </div>
        </div>
        <div className="flex gap-1.5 px-3.5 pb-2.5" role="radiogroup" aria-label="Filter op status">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cx(
                "rounded-full border px-2.5 py-1 text-[12.5px] font-medium",
                filter === f.id ? "border-accent bg-accent text-accent-ink" : "border-line-strong text-muted hover:text-text",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
        <ul
          aria-label="Alle ideeën"
          className="flex snap-x gap-2 overflow-x-auto px-3.5 pb-3.5 pt-1 md:block md:min-h-0 md:flex-1 md:space-y-0.5 md:overflow-y-auto md:overflow-x-hidden md:px-2"
        >
          {shown.length === 0 ? (
            <li className="px-2.5 py-3 text-sm text-faint">Geen ideeën gevonden.</li>
          ) : (
            shown.map((i) => {
              const on = selected?.id === i.id;
              return (
                <li key={i.id} className="shrink-0 snap-start md:shrink">
                  <button
                    type="button"
                    onClick={() => setSelectedId(i.id)}
                    aria-current={on ? "true" : undefined}
                    className={cx(
                      "flex max-w-[220px] items-center gap-2.5 rounded-full border px-3.5 py-2 text-left md:w-full md:max-w-none md:rounded-lg md:border-0 md:px-2.5",
                      on
                        ? "border-accent bg-accent/15 md:shadow-[inset_3px_0_0_var(--color-accent)]"
                        : "border-line-strong hover:bg-raised",
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cx("h-2 w-2 shrink-0 rounded-full", i.status === "developed" ? "bg-ok" : "bg-accent-soft")}
                    />
                    <span className="min-w-0 flex-1 truncate text-[14.5px] font-medium">{i.title}</span>
                    <span className="hidden shrink-0 text-xs text-faint md:inline">{i.date}</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>
      </div>

      <div className="min-w-0 overflow-y-auto px-4 py-5 md:px-8 md:py-7">
        {selected ? (
          <IdeaDetail key={selected.id} idea={selected} vercel={vercel} vercelNote={vercelNote} />
        ) : null}
      </div>
    </div>
  );
}

function IdeaDetail({
  idea,
  vercel,
  vercelNote,
}: {
  idea: PickerIdea;
  vercel: VercelChoice[] | null;
  vercelNote: string | null;
}) {
  const [panel, setPanel] = useState<"none" | "start" | "edit" | "drop">("none");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const developed = idea.status === "developed";

  function changeStatus(status: string) {
    setError(null);
    startTransition(async () => {
      const result = await setIdeaStatus(idea.id, status);
      if (!result.ok) setError(result.error);
    });
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    fd.set("id", idea.id);
    setError(null);
    startTransition(async () => {
      const result = await updateIdea(fd);
      if (result.ok) setPanel("none");
      else setError(result.error);
    });
  }

  const btn = "h-10 rounded-lg border border-line-strong bg-raised px-4 text-sm font-semibold hover:border-muted disabled:opacity-50";

  return (
    <div id={`idee-${idea.id}`} className={cx(pending && "opacity-70")}>
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <span
          className={cx(
            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
            developed ? "bg-ok/15 text-ok" : "bg-accent/15 text-accent-soft",
          )}
        >
          {developed ? "Uitgewerkt" : "Nieuw"}
        </span>
        <span className="text-[13px] text-faint">Opgeschreven op {idea.date}</span>
      </div>

      {panel === "edit" ? (
        <form onSubmit={save} className="max-w-2xl space-y-3">
          <label htmlFor={`pt-${idea.id}`} className="sr-only">
            Titel
          </label>
          <input
            id={`pt-${idea.id}`}
            name="title"
            defaultValue={idea.title}
            required
            maxLength={120}
            autoFocus
            autoComplete="off"
            className={cx(fieldClass, "h-11 w-full font-display text-lg font-bold")}
          />
          <label htmlFor={`pb-${idea.id}`} className="sr-only">
            Uitleg
          </label>
          <textarea
            id={`pb-${idea.id}`}
            name="body"
            defaultValue={idea.body ?? ""}
            rows={5}
            maxLength={4000}
            placeholder="Uitleg (optioneel)"
            className={cx(fieldClass, "w-full py-2")}
          />
          <div className="flex gap-2">
            <button type="submit" disabled={pending} className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-50">
              {pending ? "Bezig…" : "Opslaan"}
            </button>
            <button type="button" onClick={() => setPanel("none")} className="h-10 rounded-lg px-3 text-sm text-muted hover:text-text">
              Annuleren
            </button>
          </div>
        </form>
      ) : (
        <>
          <h3 className="mb-3 break-words font-display text-2xl font-bold leading-tight">{idea.title}</h3>
          {idea.body ? (
            <p className="max-w-2xl whitespace-pre-line break-words text-[15px] text-muted">{idea.body}</p>
          ) : (
            <p className="text-sm text-faint">Nog geen uitleg bij dit idee.</p>
          )}
          {idea.hasImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/ideeen/image/${idea.id}`}
              alt={`Afbeelding bij ${idea.title}`}
              className="mt-4 max-h-56 max-w-full rounded-xl border border-line object-contain"
            />
          ) : null}
        </>
      )}

      <div className="mt-6 border-t border-line pt-5">
        <p className="mb-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-muted">Wat wil je doen?</p>
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button
            type="button"
            aria-expanded={panel === "start"}
            onClick={() => setPanel(panel === "start" ? "none" : "start")}
            className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover"
          >
            Omzetten naar project →
          </button>
          <button type="button" onClick={() => setPanel(panel === "edit" ? "none" : "edit")} className={btn}>
            Bewerken
          </button>
          <button type="button" disabled={pending} onClick={() => changeStatus(developed ? "new" : "developed")} className={btn}>
            {developed ? "Terug naar nieuw" : "Markeer als uitgewerkt"}
          </button>
          {panel === "drop" ? (
            <span className="flex items-center gap-1">
              <button
                type="button"
                disabled={pending}
                onClick={() => changeStatus("dropped")}
                className="h-10 rounded-lg border border-bad/50 px-3 text-sm text-bad-text hover:bg-bad/10"
              >
                Ja, schrappen
              </button>
              <button type="button" onClick={() => setPanel("none")} className="h-10 rounded-lg px-3 text-sm text-muted hover:text-text">
                Nee
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setPanel("drop")} className="h-10 rounded-lg px-3 text-sm font-semibold text-bad-text hover:bg-bad/10">
              Schrappen
            </button>
          )}
        </div>
        {panel === "start" ? (
          <StartProject id={idea.id} vercel={vercel} vercelNote={vercelNote} onCancel={() => setPanel("none")} />
        ) : null}
        {error ? (
          <p role="alert" className="mt-2 text-sm text-bad-text">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

/** Kies: importeren uit Vercel (naam blijft die van het idee) of starten zonder Vercel; intern of extern. */
function StartProject({
  id,
  vercel,
  vercelNote,
  onCancel,
}: {
  id: string;
  vercel: VercelChoice[] | null;
  vercelNote: string | null;
  onCancel: () => void;
}) {
  const canVercel = !!vercel && vercel.length > 0;
  const [mode, setMode] = useState<"vercel" | "zonder">(canVercel ? "vercel" : "zonder");
  const [scope, setScope] = useState<"internal" | "external">("internal");
  const [vercelId, setVercelId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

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
    <div className="mt-3.5 space-y-3 rounded-xl border border-accent/50 bg-accent/5 p-4">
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
              className="h-10 w-full max-w-md rounded-lg border border-line bg-ink px-2 text-sm text-text"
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
            {vercelNote ?? "Er zijn geen Vercel-projecten meer om te koppelen."} Je kunt het project ook zonder Vercel starten en later
            koppelen bij Beheren.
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
        <button type="button" onClick={onCancel} className="h-10 rounded-lg px-3 text-sm text-muted hover:text-text">
          Annuleren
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
