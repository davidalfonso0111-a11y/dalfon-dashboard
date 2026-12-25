"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteEvent, deleteSeriesFrom } from "@/app/(app)/agenda/actions";
import { EventForm } from "@/components/agenda/event-form";
import { cx } from "@/components/ui";
import { reminderLabel, timeInBrussels, type DayItem } from "@/lib/agenda/logic";

/** Eén regel in de dagweergave: afspraak, herinnering of taakdeadline. */
export function DayItemRow({ item, date }: { item: DayItem; date: string }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (item.type === "deadline") {
    const { deadline } = item;
    return (
      <li className="flex items-center gap-3 rounded-xl border border-line bg-panel px-4 py-3">
        <span className="rounded-md bg-warn/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-warn">
          Deadline
        </span>
        <Link
          href="/taken"
          className={cx("min-w-0 flex-1 truncate text-[15px] hover:underline", deadline.done && "text-muted line-through")}
        >
          {deadline.title}
        </Link>
      </li>
    );
  }

  const { event } = item;
  if (editing) {
    return (
      <li className="rounded-xl border border-line-strong bg-panel p-4">
        <EventForm date={date} event={event} onDone={() => setEditing(false)} />
      </li>
    );
  }

  const remind = reminderLabel(event.remind_minutes_before);
  const time = event.all_day
    ? "Hele dag"
    : event.ends_at
      ? `${timeInBrussels(event.starts_at)} – ${timeInBrussels(event.ends_at)}`
      : timeInBrussels(event.starts_at);

  return (
    <li className="rounded-xl border border-line bg-panel px-4 py-3">
      <div className="flex items-start gap-3">
        <span
          className={cx(
            "mt-0.5 rounded-md px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide",
            event.kind === "herinnering" ? "bg-accent/15 text-accent" : "bg-raised text-muted",
          )}
        >
          {event.kind === "herinnering" ? "Herinnering" : "Afspraak"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-medium">{event.title}</p>
          <p className="text-sm text-muted">
            {time}
            {remind ? ` · melding: ${remind.toLowerCase()}` : ""}
            {event.source === "bot" ? " · via Telegram" : ""}
            {event.series_id ? " · ↻ reeks" : ""}
          </p>
          {event.notes ? <p className="mt-1 whitespace-pre-line text-sm text-muted">{event.notes}</p> : null}
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="h-9 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-text"
          >
            Aanpassen
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!window.confirm("Deze afspraak verwijderen?")) return;
              startTransition(async () => {
                const result = await deleteEvent(event.id);
                setError(result.ok ? null : result.error);
              });
            }}
            className="h-9 rounded-lg px-3 text-sm text-bad hover:bg-bad/10 disabled:opacity-60"
          >
            {event.series_id ? "Alleen deze" : "Verwijderen"}
          </button>
          {event.series_id ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                if (!window.confirm("Deze en alle volgende van de reeks verwijderen?")) return;
                startTransition(async () => {
                  const result = await deleteSeriesFrom(event.id);
                  setError(result.ok ? null : result.error);
                });
              }}
              className="h-9 rounded-lg px-3 text-sm text-bad hover:bg-bad/10 disabled:opacity-60"
            >
              Deze en volgende
            </button>
          ) : null}
        </div>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-bad">
          {error}
        </p>
      ) : null}
    </li>
  );
}
