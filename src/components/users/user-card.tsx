"use client";

import { useState, useTransition } from "react";
import { deleteUser, resetUserPassword, updateUserFeatures } from "@/app/(app)/gebruikers/actions";
import { cx } from "@/components/ui";
import { formatDateTime } from "@/lib/dates";
import type { ManagedUser } from "@/lib/admin/logic";
import { FeatureCheckboxes } from "./feature-checkboxes";
import { PasswordField } from "./password-field";

type Notice = { kind: "ok" | "error"; text: string } | null;

export function UserCard({ user }: { user: ManagedUser }) {
  const [notice, setNotice] = useState<Notice>(null);
  const [confirming, setConfirming] = useState(false);
  const [resetKey, setResetKey] = useState(0);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>, success?: string, after?: () => void) {
    setNotice(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        if (success) setNotice({ kind: "ok", text: success });
        after?.();
      } else {
        setNotice({ kind: "error", text: result.error });
      }
    });
  }

  return (
    <li className={cx("card rounded-2xl border border-line bg-panel p-4", pending && "opacity-70")}>
      <h3 className="break-all text-[16px] font-semibold">{user.email}</h3>
      <p className="mt-0.5 text-xs text-faint">
        Aangemaakt {user.createdAt ? formatDateTime(user.createdAt) : "?"} · Laatst ingelogd{" "}
        {user.lastSignInAt ? formatDateTime(user.lastSignInAt) : "nog nooit"}
      </p>

      <form
        action={(fd) => run(() => updateUserFeatures(fd), "Functies opgeslagen.")}
        className="mt-3 space-y-3"
      >
        <input type="hidden" name="id" value={user.id} />
        <FeatureCheckboxes defaultChecked={user.features} idPrefix={`f-${user.id}`} />
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-lg bg-raised px-3.5 text-sm hover:bg-line disabled:opacity-60"
        >
          Functies opslaan
        </button>
      </form>

      <details className="mt-3 border-t border-line pt-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center text-sm text-muted hover:text-text [&::-webkit-details-marker]:hidden">
          Wachtwoord resetten
        </summary>
        <form
          key={resetKey}
          action={(fd) =>
            run(() => resetUserPassword(fd), "Nieuw wachtwoord ingesteld. Geef het zelf door.", () => setResetKey((k) => k + 1))
          }
          className="space-y-3 pb-2"
        >
          <input type="hidden" name="id" value={user.id} />
          <PasswordField id={`pw-${user.id}`} label="Nieuw wachtwoord" />
          <button
            type="submit"
            disabled={pending}
            className="h-10 rounded-lg bg-raised px-3.5 text-sm hover:bg-line disabled:opacity-60"
          >
            Wachtwoord instellen
          </button>
        </form>
      </details>

      <div className="mt-2 flex justify-end border-t border-line pt-3">
        {confirming ? (
          <span className="flex flex-wrap items-center justify-end gap-1">
            <span className="text-[13px] text-muted">Account en alle gegevens verwijderen?</span>
            <button
              type="button"
              onClick={() => run(() => deleteUser(user.id))}
              disabled={pending}
              className="h-9 rounded-md border border-bad/50 px-3 text-[13px] text-bad hover:bg-bad/10"
            >
              Ja, verwijderen
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="h-9 rounded-md px-3 text-[13px] text-muted hover:bg-raised"
            >
              Annuleren
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="h-9 rounded-md px-3 text-[13px] text-faint hover:bg-raised hover:text-bad-text"
          >
            Gebruiker verwijderen
          </button>
        )}
      </div>

      {notice ? (
        <p role={notice.kind === "error" ? "alert" : "status"} className={cx("mt-2 text-sm", notice.kind === "error" ? "text-bad-text" : "text-ok")}>
          {notice.text}
        </p>
      ) : null}
    </li>
  );
}
