"use client";

import { useState, useTransition } from "react";
import { deleteInboxItem, dismissInboxItem } from "@/app/(app)/voorstellen/actions";
import { IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { formatDateTime, formatLongDate } from "@/lib/dates";
import { KIND_LABEL, STATUS_LABEL, sendingIsStale, type InboxItem } from "@/lib/ai-inbox/logic";

const HINT = {
  email: "Goedkeuren doe je in Telegram: tik bij Eunice op Verstuur of Annuleer.",
  other: "Vraag Eunice in Telegram om dit toe te voegen.",
  stuck: "Het verzenden is halverwege gestopt. Kijk in de verzonden mails van Gmail of hij toch weg is.",
} as const;

type Run = (id: string) => Promise<{ ok: true } | { ok: false; error: string }>;

export function InboxCard({ item }: { item: InboxItem }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const isEmail = item.kind === "email";
  const waiting = item.status === "new" || item.status === "failed";
  const sending = item.status === "sending";
  const stuck = sending && sendingIsStale(item.processed_at);
  const handled = !waiting && !sending;

  function run(action: Run) {
    setError(null);
    startTransition(async () => {
      const result = await action(item.id);
      if (!result.ok) setError(result.error);
    });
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

      {waiting || stuck ? (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 flex-1 text-[13px] text-muted">{HINT[stuck ? "stuck" : isEmail ? "email" : "other"]}</p>
          <button
            type="button"
            onClick={() => run(dismissInboxItem)}
            disabled={pending}
            className="h-10 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-text disabled:opacity-60"
          >
            {pending ? "Bezig…" : "Weghalen"}
          </button>
        </div>
      ) : null}
      {sending && !stuck ? <p className="mt-2 text-sm text-muted">Bezig met verzenden…</p> : null}
      {error ? <p role="alert" className="mt-2 text-sm text-bad">{error}</p> : null}
    </li>
  );
}
