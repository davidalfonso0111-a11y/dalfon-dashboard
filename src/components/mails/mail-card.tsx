"use client";

import { useState, useTransition } from "react";
import { deleteMail, setMailDone } from "@/app/(app)/postvak/actions";
import { IconCheck, IconExternal, IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { formatDateTime } from "@/lib/dates";
import { CATEGORY_LABEL, gmailHref, replyHref, type Mail } from "@/lib/mails/logic";

const quietButton =
  "press inline-flex h-10 items-center gap-1.5 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-text disabled:opacity-60";

export function MailCard({ mail }: { mail: Mail }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const done = mail.status === "done";

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <li
      className={cx(
        "card rounded-2xl border border-line bg-panel p-4",
        mail.urgency === "dringend" && !done && "border-bad/40",
        pending && "opacity-70",
        done && "opacity-80",
      )}
    >
      <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="rounded-md bg-raised px-1.5 py-0.5 text-[11px] font-medium">{CATEGORY_LABEL[mail.category]}</span>
        <span>{formatDateTime(mail.received_at)}</span>
        {!mail.sorted ? <span className="text-warn">Nog niet door AI gesorteerd</span> : null}
      </p>
      <h4 className="mt-1.5 break-words text-[16px] font-semibold leading-snug">{mail.subject || "(geen onderwerp)"}</h4>
      <p className="break-all text-[13px] text-muted">
        {mail.from_name ? `${mail.from_name} · ` : ""}
        {mail.reply_to ?? mail.from_address}
      </p>
      {mail.summary ? <p className="mt-2 break-words text-[14.5px] leading-snug">{mail.summary}</p> : null}
      {mail.action ? (
        <p className="mt-1.5 break-words text-[14px] text-accent-soft">
          <span className="font-semibold">Te doen:</span> {mail.action}
        </p>
      ) : null}
      {mail.body ? (
        <details className="mt-2">
          <summary className="cursor-pointer text-[13px] text-muted hover:text-text">Hele mail lezen</summary>
          <p className="mt-2 max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-lg bg-raised p-3 text-[13.5px] leading-relaxed">
            {mail.body}
          </p>
        </details>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-1.5">
        {done ? (
          <>
            <button type="button" disabled={pending} onClick={() => run(() => setMailDone(mail.id, false))} className={quietButton}>
              Terugzetten
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => deleteMail(mail.id))}
              title="Alleen uit het dashboard, de mail blijft in Gmail staan"
              className={quietButton}
            >
              <IconTrash width={15} height={15} /> Uit dashboard halen
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              disabled={pending}
              onClick={() => run(() => setMailDone(mail.id, true))}
              className="press inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              <IconCheck width={16} height={16} /> {pending ? "Bezig…" : "Afgehandeld"}
            </button>
            <a href={replyHref(mail)} className={quietButton}>
              Antwoorden
            </a>
            <a href={gmailHref(mail.message_id)} target="_blank" rel="noopener noreferrer" className={quietButton}>
              Open in Gmail <IconExternal width={14} height={14} />
            </a>
          </>
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </li>
  );
}
