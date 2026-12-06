"use client";

import { useState, useTransition } from "react";
import { deleteCredential, updateCredential } from "@/app/(app)/tokens/actions";
import { IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { formatLongDate } from "@/lib/dates";
import { EXPIRY_LABEL, expiryStatus, expiryText, type Credential } from "@/lib/credentials/logic";
import { CredentialFields } from "./credential-fields";

const STATUS_CLASS = {
  expired: "border-bad/60 text-bad-text",
  soon: "border-warn/60 text-warn",
  ok: "border-line text-muted",
  none: "border-line text-faint",
} as const;

export function CredentialRow({ credential: c, today }: { credential: Credential; today: string }) {
  const [editing, setEditing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const status = expiryStatus(c.expires_on, today);

  function save(formData: FormData) {
    formData.set("id", c.id);
    setError(null);
    startTransition(async () => {
      const result = await updateCredential(formData);
      if (result.ok) setEditing(false);
      else setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteCredential(c.id);
      if (!result.ok) setError(result.error);
    });
  }

  if (editing) {
    return (
      <li className="rounded-xl border border-line-strong bg-raised p-3">
        <form action={save} className="space-y-3">
          <CredentialFields idPrefix={`cred-${c.id}`} value={c} />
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
          {error ? <p role="alert" className="text-sm text-bad-text">{error}</p> : null}
        </form>
      </li>
    );
  }

  return (
    <li className={cx("card rounded-2xl border border-line bg-panel p-3.5", pending && "opacity-70")}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="break-words text-[16px] font-semibold">{c.name}</h3>
            <span className={cx("rounded-md border px-1.5 py-0.5 text-[11px] font-medium", STATUS_CLASS[status])}>
              {EXPIRY_LABEL[status]}
            </span>
          </div>
          {c.expires_on ? (
            <p className={cx("mt-0.5 text-[13px]", status === "expired" ? "text-bad-text" : status === "soon" ? "text-warn" : "text-muted")}>
              {formatLongDate(c.expires_on)}, {expiryText(c.expires_on, today)}
            </p>
          ) : null}
          {c.purpose ? <p className="mt-1 text-[14px] text-text/85">{c.purpose}</p> : null}
          {c.location ? <p className="mt-0.5 break-words text-[13px] text-muted">Staat in: {c.location}</p> : null}
          {c.note ? <p className="mt-1 whitespace-pre-wrap break-words text-[13px] text-faint">{c.note}</p> : null}
        </div>
        <button
          type="button"
          onClick={() => setEditing(true)}
          className="h-8 shrink-0 rounded-md px-2 text-[13px] text-muted hover:bg-raised hover:text-text"
        >
          Bewerken
        </button>
        {confirming ? null : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            aria-label={`Verwijder: ${c.name}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad"
          >
            <IconTrash width={17} height={17} />
          </button>
        )}
      </div>
      {confirming ? (
        <div className="mt-2 flex flex-wrap items-center justify-end gap-1">
          <span className="text-[13px] text-muted">Verwijderen?</span>
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="h-8 rounded-md border border-bad/50 px-3 text-[13px] text-bad hover:bg-bad/10"
          >
            Ja
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="h-8 rounded-md px-3 text-[13px] text-muted hover:bg-raised"
          >
            Nee
          </button>
        </div>
      ) : null}
      {error ? <p role="alert" className="mt-2 text-sm text-bad-text">{error}</p> : null}
    </li>
  );
}
