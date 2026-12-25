"use client";

import { useState, useTransition } from "react";
import {
  acceptInboxItem,
  deleteInboxItem,
  dismissInboxItem,
  sendInboxEmail,
  updateInboxEmail,
} from "@/app/(app)/voorstellen/actions";
import { IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { fieldClass } from "@/components/trading/trade-form";
import { formatDateTime, formatLongDate } from "@/lib/dates";
import { ACCEPT_LABEL, KIND_LABEL, STATUS_LABEL, sendingIsStale, type InboxItem } from "@/lib/ai-inbox/logic";

type Run = (id: string) => Promise<{ ok: true } | { ok: false; error: string }>;

export function InboxCard({ item }: { item: InboxItem }) {
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();

  const isEmail = item.kind === "email";
  const waiting = item.status === "new" || item.status === "failed";
  const sending = item.status === "sending";
  const canRetrySending = sending && sendingIsStale(item.processed_at);
  const handled = !waiting && !sending;

  function run(action: Run) {
    setError(null);
    startTransition(async () => {
      const result = await action(item.id);
      if (!result.ok) setError(result.error);
    });
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    fd.set("id", item.id);
    setError(null);
    startTransition(async () => {
      const result = await updateInboxEmail(fd);
      if (result.ok) setEditing(false);
      else setError(result.error);
    });
  }

  if (editing && isEmail) {
    return (
      <li className="rounded-xl border border-line-strong bg-raised p-3">
        <form onSubmit={save} className="space-y-3">
          <div>
            <label htmlFor={`to-${item.id}`} className="mb-1 block text-xs text-muted">
              Aan
            </label>
            <input
              id={`to-${item.id}`}
              name="to"
              type="email"
              required
              defaultValue={item.to_address ?? ""}
              autoComplete="off"
              className={cx(fieldClass, "h-10 w-full")}
            />
          </div>
          <div>
            <label htmlFor={`subject-${item.id}`} className="mb-1 block text-xs text-muted">
              Onderwerp
            </label>
            <input
              id={`subject-${item.id}`}
              name="subject"
              required
              maxLength={120}
              defaultValue={item.title}
              autoComplete="off"
              className={cx(fieldClass, "h-10 w-full")}
            />
          </div>
          <div>
            <label htmlFor={`text-${item.id}`} className="mb-1 block text-xs text-muted">
              Tekst
            </label>
            <textarea
              id={`text-${item.id}`}
              name="text"
              required
              rows={7}
              maxLength={2000}
              defaultValue={item.body ?? ""}
              className={cx(fieldClass, "w-full py-2")}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              {pending ? "Bezig…" : "Opslaan"}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="h-10 rounded-lg px-3 text-sm text-muted hover:bg-panel hover:text-text"
            >
              Annuleren
            </button>
          </div>
        </form>
        {error ? <p role="alert" className="mt-2 text-sm text-bad">{error}</p> : null}
      </li>
    );
  }

  return (
    <li className={cx("card rounded-2xl border border-line bg-panel p-3.5", pending && "opacity-70", handled && "opacity-80")}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="mb-1 flex flex-wrap items-center gap-2 text-xs text-faint">
            <span className="rounded-md bg-raised px-1.5 py-0.5 text-[11px] font-medium text-muted">
              {KIND_LABEL[item.kind]}
            </span>
            {item.status !== "new" ? (
              <span className={cx(item.status === "failed" && "text-bad")}>{STATUS_LABEL[item.status]}</span>
            ) : null}
            <span>{formatDateTime(item.sent_at ?? item.created_at)}</span>
          </p>
          {isEmail ? <p className="break-all text-[13px] text-muted">Aan: {item.to_address}</p> : null}
          <h3 className="break-words text-[16px] font-semibold leading-snug">{item.title}</h3>
          {item.due_date ? <p className="mt-0.5 text-[13px] text-muted">Deadline: {formatLongDate(item.due_date)}</p> : null}
          {item.body ? (
            <p className="mt-2 whitespace-pre-wrap break-words text-[14px] leading-snug text-text/85">{item.body}</p>
          ) : null}
          {item.status === "failed" && item.send_error ? (
            <p className="mt-2 text-[13px] text-bad">{item.send_error}</p>
          ) : null}
        </div>
        {handled ? (
          <button
            type="button"
            onClick={() => run(deleteInboxItem)}
            disabled={pending}
            aria-label={`Verwijder: ${item.title}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad"
          >
            <IconTrash width={17} height={17} />
          </button>
        ) : null}
      </div>

      {waiting && !isEmail ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => run(acceptInboxItem)}
            disabled={pending}
            className="h-10 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
          >
            {pending ? "Bezig…" : ACCEPT_LABEL[item.kind]}
          </button>
          <button
            type="button"
            onClick={() => run(dismissInboxItem)}
            disabled={pending}
            className="h-10 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-text disabled:opacity-60"
          >
            Negeren
          </button>
        </div>
      ) : null}

      {isEmail && (waiting || canRetrySending) ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => run(sendInboxEmail)}
            disabled={pending}
            className="h-10 max-w-full rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
          >
            <span className="block truncate">
              {pending ? "Bezig…" : item.status === "failed" || canRetrySending ? "Opnieuw proberen" : "Verzenden"}
              {pending ? "" : ` naar ${item.to_address ?? ""}`}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setEditing(true)}
            disabled={pending}
            className="h-10 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-text disabled:opacity-60"
          >
            Bewerken
          </button>
          <button
            type="button"
            onClick={() => run(dismissInboxItem)}
            disabled={pending}
            className="h-10 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-text disabled:opacity-60"
          >
            Negeren
          </button>
        </div>
      ) : null}
      {isEmail && item.status === "failed" ? (
        <p className="mt-2 text-xs text-faint">
          Zie je de mail toch in het verzonden-mapje van het mailadres? Probeer dan niet opnieuw, maar negeer dit concept.
        </p>
      ) : null}
      {sending && !canRetrySending ? <p className="mt-2 text-sm text-muted">Bezig met verzenden…</p> : null}
      {error ? <p role="alert" className="mt-2 text-sm text-bad">{error}</p> : null}
    </li>
  );
}
