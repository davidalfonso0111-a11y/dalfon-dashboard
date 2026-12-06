"use client";

import { useEffect, useState, useTransition } from "react";
import { setIdeaStatus } from "@/app/(app)/ideeen/actions";
import { IconGrid, IconKanban } from "@/components/icons";
import { cx } from "@/components/ui";
import { STATUSES, STATUS_LABEL, type IdeaGroups, type IdeaStatus } from "@/lib/ideas/logic";
import { IdeaCard } from "./idea-card";

/** Kleur per status: stip in de kolomkop en strip bovenaan de kaart. */
export const STATUS_COLOR: Record<IdeaStatus, string> = {
  new: "var(--color-accent)",
  developed: "var(--color-ok)",
  dropped: "var(--color-faint)",
};

const VIEW_KEY = "dalfon-ideas-view";
type View = "kanban" | "grid";

/**
 * Ideeën als Kanban (een kolom per status) of als grid, te wisselen met een gesegmenteerde knop.
 * Slepen naar een andere kolom zet de status (zelfde actie als de statuskeuze op de kaart).
 */
export function IdeaSections({
  groups,
  projectByIdea,
  canProjects = false,
}: {
  groups: IdeaGroups;
  /** Idee-id → naam van het project dat eruit ontstond. */
  projectByIdea?: Record<string, string>;
  canProjects?: boolean;
}) {
  const [view, setView] = useState<View>("kanban");
  const [over, setOver] = useState<IdeaStatus | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  useEffect(() => {
    try {
      // Eenmalig de bewaarde weergave inlezen (localStorage bestaat niet op de server).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (localStorage.getItem(VIEW_KEY) === "grid") setView("grid");
    } catch {}
  }, []);

  function choose(v: View) {
    setView(v);
    try {
      localStorage.setItem(VIEW_KEY, v);
    } catch {}
  }

  function drop(status: IdeaStatus, id: string) {
    setOver(null);
    setDragging(null);
    const from = STATUSES.find((s) => groups[s].some((i) => i.id === id));
    if (!from || from === status) return;
    setError(null);
    startTransition(async () => {
      const result = await setIdeaStatus(id, status);
      if (!result.ok) setError(result.error);
    });
  }

  const total = groups.new.length + groups.developed.length + groups.dropped.length;
  if (total === 0) {
    return (
      <div className="card flex flex-col items-center rounded-2xl border border-dashed border-line-strong px-4 py-10 text-center">
        <svg viewBox="0 0 96 64" width="96" height="64" fill="none" aria-hidden="true" className="mb-3">
          <rect x="14" y="10" width="68" height="44" rx="10" stroke="var(--color-line-strong)" strokeWidth="1.5" strokeDasharray="4 4" />
          <path d="M48 22v20M38 32h20" stroke="var(--color-accent)" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
        <p className="text-muted">Nog geen ideeën. Schrijf hierboven het eerste op.</p>
        <a href="#idea-title" className="press mt-4 inline-flex h-10 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink">
          + Idee
        </a>
      </div>
    );
  }

  const renderCard = (status: IdeaStatus, i: IdeaGroups[IdeaStatus][number]) => (
    <IdeaCard
      key={i.id}
      idea={i}
      projectName={projectByIdea?.[i.id] ?? null}
      canProjects={canProjects}
      stripColor={STATUS_COLOR[status]}
      draggable={view === "kanban"}
      dragging={dragging === i.id}
      onDragStart={() => setDragging(i.id)}
      onDragEnd={() => {
        setDragging(null);
        setOver(null);
      }}
    />
  );

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Weergave" className="inline-flex rounded-xl border border-line bg-raised p-1">
          {(
            [
              ["kanban", "Kanban", IconKanban],
              ["grid", "Grid", IconGrid],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              aria-pressed={view === id}
              onClick={() => choose(id)}
              className={cx(
                "press flex h-8 items-center gap-2 rounded-lg px-3 text-[13px] font-semibold",
                view === id
                  ? "bg-panel text-text shadow-[0_1px_3px_rgb(0_0_0/0.25),0_0_0_1px_var(--color-line-strong)]"
                  : "text-muted hover:text-text",
              )}
            >
              <Icon width={16} height={16} />
              {label}
            </button>
          ))}
        </div>
        {view === "kanban" ? (
          <p className="hidden text-sm text-muted sm:block">Sleep een kaart naar een andere kolom om de status te wijzigen.</p>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="mb-4 rounded-lg border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad-text">
          {error}
        </p>
      ) : null}

      {view === "kanban" ? (
        <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
          {STATUSES.map((status) => (
            <section
              key={status}
              aria-labelledby={`kolom-${status}`}
              onDragOver={(e) => {
                e.preventDefault();
                if (over !== status) setOver(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData("text/plain");
                if (id) drop(status, id);
              }}
              className={cx(
                "w-[85%] shrink-0 snap-start rounded-2xl border bg-shell p-3 transition-colors duration-150 sm:w-auto",
                over === status ? "border-accent bg-accent/6" : "border-line",
              )}
            >
              <h2 id={`kolom-${status}`} className="flex items-center gap-2 px-1.5 pb-3 pt-1 font-sans text-[14px] font-semibold">
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ background: STATUS_COLOR[status], boxShadow: `0 0 10px ${STATUS_COLOR[status]}` }}
                />
                {STATUS_LABEL[status]}
                <span className="font-mono text-xs font-normal text-muted">{groups[status].length}</span>
              </h2>
              {groups[status].length > 0 ? (
                <ul className="space-y-2.5">{groups[status].map((i) => renderCard(status, i))}</ul>
              ) : (
                <p className="rounded-xl border border-dashed border-line-strong px-3 py-6 text-center text-sm text-muted">
                  Sleep een idee hierheen.
                </p>
              )}
            </section>
          ))}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {STATUSES.flatMap((status) => groups[status].map((i) => renderCard(status, i)))}
        </ul>
      )}
    </div>
  );
}
