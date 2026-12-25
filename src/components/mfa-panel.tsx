"use client";

import { useEffect, useState, useTransition } from "react";
import { confirmMfa, disableMfa, mfaFactor, startMfa } from "@/lib/mfa-actions";

const primary = "inline-flex h-11 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink disabled:opacity-60";

export function MfaPanel() {
  const [active, setActive] = useState<boolean | null>(null);
  const [setup, setSetup] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    mfaFactor().then((id) => setActive(Boolean(id)));
  }, []);

  if (active === null) return <p className="text-sm text-muted">Laden…</p>;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-panel p-4">
      {active ? (
        <>
          <p className="text-sm font-medium text-ok">Staat aan.</p>
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!window.confirm("Tweestapsverificatie uitzetten? Dan is alleen je wachtwoord nodig.")) return;
              startTransition(async () => {
                const r = await disableMfa();
                if (r.ok) setActive(false);
                setError(r.ok ? null : r.error);
              });
            }}
            className="h-10 rounded-lg border border-line px-3 text-sm text-bad hover:bg-bad/10"
          >
            Uitzetten
          </button>
        </>
      ) : setup ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const input = String(new FormData(e.currentTarget).get("code") ?? "");
            startTransition(async () => {
              const r = await confirmMfa(setup.factorId, input);
              if (r.ok) {
                setSetup(null);
                setActive(true);
              }
              setError(r.ok ? null : r.error);
            });
          }}
          className="space-y-3"
        >
          <p className="text-sm">1. Scan deze code met een verificatie-app (Google Authenticator, Microsoft Authenticator of 1Password).</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={setup.qr} alt="QR-code voor je verificatie-app" width={180} height={180} className="rounded-lg bg-white p-2" />
          <p className="break-all text-xs text-muted">
            Scannen lukt niet? Typ deze sleutel over: <code>{setup.secret}</code>. Bewaar hem veilig en deel hem met niemand.
          </p>
          <p className="text-sm">2. Vul de code van 6 cijfers in die de app toont.</p>
          <div className="flex gap-2">
            <input
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label="Code van 6 cijfers"
              maxLength={7}
              required
              className="h-11 w-32 rounded-lg border border-line-strong bg-ink px-3 font-mono text-lg tracking-widest focus:border-accent focus:outline-none"
            />
            <button type="submit" disabled={pending} className={primary}>
              Aanzetten
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              const r = await startMfa();
              if (r.ok) setSetup(r);
              setError(r.ok ? null : r.error);
            })
          }
          className={primary}
        >
          Instellen
        </button>
      )}
      {error ? (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
