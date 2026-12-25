"use client";

import { useRef, useState, useTransition } from "react";
import { createEvent, updateEvent } from "@/app/(app)/agenda/actions";
import { SwitchField } from "@/components/switch";
import { Field, FormMessage } from "@/components/ui";
import {
  REMINDER_OPTIONS,
  REPEAT_OPTIONS,
  dateInBrussels,
  timeInBrussels,
  type CalendarEvent,
  type EventKind,
} from "@/lib/agenda/logic";

const control =
  "h-11 w-full rounded-lg border border-line-strong bg-ink px-3 text-[15px] text-text focus:border-accent focus:outline-none";

/** Nieuwe afspraak of herinnering, of (met `event`) een bestaande aanpassen. */
export function EventForm({
  date,
  event,
  onDone,
}: {
  date: string;
  event?: CalendarEvent;
  onDone?: () => void;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [kind, setKind] = useState<EventKind>(event?.kind ?? "afspraak");
  const [allDay, setAllDay] = useState(event?.all_day ?? false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const editing = Boolean(event);
  const hideTimes = kind === "afspraak" && allDay;

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = editing ? await updateEvent(null, formData) : await createEvent(null, formData);
      if (result.ok) {
        setError(null);
        if (!editing) {
          formRef.current?.reset();
          setAllDay(false);
        }
        onDone?.();
      } else {
        setError(result.error);
      }
    });
  }

  const idp = event ? `edit-${event.id}` : "new-event";

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3">
      {event ? <input type="hidden" name="id" value={event.id} /> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Soort" htmlFor={`${idp}-kind`}>
          <select
            id={`${idp}-kind`}
            name="kind"
            value={kind}
            onChange={(e) => setKind(e.target.value as EventKind)}
            className={control}
          >
            <option value="afspraak">Afspraak</option>
            <option value="herinnering">Herinnering</option>
          </select>
        </Field>
        <Field label="Datum" htmlFor={`${idp}-date`}>
          <input
            id={`${idp}-date`}
            name="date"
            type="date"
            required
            defaultValue={event ? dateInBrussels(event.starts_at) : date}
            className={control}
          />
        </Field>
      </div>

      <Field label="Titel" htmlFor={`${idp}-title`}>
        <input
          id={`${idp}-title`}
          name="title"
          type="text"
          required
          maxLength={200}
          autoComplete="off"
          defaultValue={event?.title}
          placeholder={kind === "herinnering" ? "Waaraan moet ik je herinneren?" : "Bijvoorbeeld: gesprek met klant"}
          className={control}
        />
      </Field>

      {kind === "afspraak" ? (
        <SwitchField
          name="allDay"
          label="Hele dag"
          hint="Zonder tijdstip en zonder melding."
          defaultChecked={event?.all_day ?? false}
          onChange={setAllDay}
        />
      ) : null}

      {hideTimes ? null : (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={kind === "herinnering" ? "Tijd" : "Van"} htmlFor={`${idp}-time`}>
            <input
              id={`${idp}-time`}
              name="time"
              type="time"
              required
              defaultValue={event && !event.all_day ? timeInBrussels(event.starts_at) : ""}
              className={control}
            />
          </Field>
          {kind === "afspraak" ? (
            <Field label="Tot (optioneel)" htmlFor={`${idp}-end`}>
              <input
                id={`${idp}-end`}
                name="endTime"
                type="time"
                defaultValue={event?.ends_at ? timeInBrussels(event.ends_at) : ""}
                className={control}
              />
            </Field>
          ) : null}
        </div>
      )}

      {hideTimes ? null : (
        <Field label="Melding op je toestel" htmlFor={`${idp}-remind`}>
          <select
            id={`${idp}-remind`}
            name="remind"
            defaultValue={event?.remind_minutes_before === null || event === undefined ? (kind === "herinnering" ? "0" : "") : String(event.remind_minutes_before)}
            key={kind}
            className={control}
          >
            {REMINDER_OPTIONS.filter((o) => kind === "afspraak" || o.value !== "").map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      )}

      {editing ? null : (
        <Field label="Herhalen" htmlFor={`${idp}-repeat`}>
          <select id={`${idp}-repeat`} name="repeat" defaultValue="" className={control}>
            {REPEAT_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field label="Notitie (optioneel)" htmlFor={`${idp}-notes`}>
        <textarea
          id={`${idp}-notes`}
          name="notes"
          rows={2}
          maxLength={1000}
          defaultValue={event?.notes ?? ""}
          className={`${control} h-auto py-2`}
        />
      </Field>

      {error ? <FormMessage tone="error">{error}</FormMessage> : null}

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
        >
          {editing ? "Opslaan" : "Toevoegen"}
        </button>
        {editing && onDone ? (
          <button
            type="button"
            onClick={onDone}
            className="inline-flex h-11 items-center rounded-lg border border-line px-4 text-sm text-muted hover:border-line-strong hover:text-text"
          >
            Annuleren
          </button>
        ) : null}
      </div>
    </form>
  );
}
