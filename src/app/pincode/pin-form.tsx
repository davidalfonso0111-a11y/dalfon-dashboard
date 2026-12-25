"use client";

import { useActionState, useEffect, useState } from "react";
import { forgotPin, unlock, type PinState } from "@/lib/pin/actions";
import { PIN_FLAG } from "@/components/pin-lock";

export function PinForm() {
  const [state, action, pending] = useActionState<PinState, FormData>(unlock, {});
  const [forgot, setForgot] = useState<string>();

  useEffect(() => {
    if (state.ok) window.location.replace("/");
  }, [state]);

  return (
    <>
      <form
        action={action}
        onSubmit={() => {
          // Alvast markeren; de server blijft op slot als de code niet klopt.
          try {
            sessionStorage.setItem(PIN_FLAG, "1");
          } catch {}
        }}
        className="space-y-4"
      >
        <input
          name="pin"
          type="password"
          inputMode="numeric"
          pattern="[0-9]{4,6}"
          maxLength={6}
          autoComplete="off"
          autoFocus
          required
          aria-label="Pincode"
          className="h-16 w-full rounded-2xl border border-line bg-panel text-center text-2xl tracking-[0.5em]"
        />
        <button type="submit" disabled={pending} className="press h-12 w-full rounded-xl bg-accent font-semibold text-white disabled:opacity-60">
          {pending ? "Even kijken…" : "Openen"}
        </button>
        <p role="alert" className="min-h-5 text-sm text-bad-text">
          {state.error ?? forgot}
        </p>
      </form>
      <button type="button" className="text-sm text-muted hover:underline" onClick={async () => setForgot((await forgotPin())?.error)}>
        Code vergeten
      </button>
    </>
  );
}
