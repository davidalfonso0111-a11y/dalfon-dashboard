"use client";

import { useActionState } from "react";
import { removePin, savePin, type PinState } from "@/lib/pin/actions";
import { PIN_FLAG } from "@/components/pin-lock";

const primary = "inline-flex h-11 items-center rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink disabled:opacity-60";

function markOpen() {
  try {
    sessionStorage.setItem(PIN_FLAG, "1");
  } catch {}
}

function PinInput({ name, label }: { name: string; label: string }) {
  return (
    <label className="block text-sm">
      {label}
      <input name={name} type="password" inputMode="numeric" pattern="[0-9]{4,6}" maxLength={6} autoComplete="off" required
        className="mt-1 block h-11 w-40 rounded-lg border border-line bg-ink px-3 text-lg tracking-[0.3em]" />
    </label>
  );
}

export function PinPanel({ active }: { active: boolean }) {
  const [saved, save, saving] = useActionState<PinState, FormData>(savePin, {});
  const [removed, remove, removing] = useActionState<PinState, FormData>(removePin, {});
  return (
    <div className="space-y-4 rounded-xl border border-line bg-panel p-4">
      {active ? <p className="text-sm font-medium text-ok">Staat aan.</p> : null}
      <form action={save} onSubmit={markOpen} className="space-y-3">
        <PinInput name="pin" label={active ? "Nieuwe code (4 tot 6 cijfers)" : "Kies een code (4 tot 6 cijfers)"} />
        <PinInput name="again" label="Nog een keer" />
        <button type="submit" disabled={saving} className={primary}>
          {active ? "Code wijzigen" : "Pincode aanzetten"}
        </button>
        {saved.error ? <p role="alert" className="text-sm text-bad-text">{saved.error}</p> : null}
      </form>
      {active ? (
        <form action={remove} className="space-y-3 border-t border-line pt-3">
          <PinInput name="pin" label="Huidige code, om uit te zetten" />
          <button type="submit" disabled={removing} className="h-10 rounded-lg border border-line px-3 text-sm text-bad hover:bg-bad/10">
            Uitzetten
          </button>
          {removed.error ? <p role="alert" className="text-sm text-bad-text">{removed.error}</p> : null}
        </form>
      ) : null}
    </div>
  );
}
