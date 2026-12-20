"use client";

import { useActionState, useState } from "react";
import { submitAanvraag, type AanvraagState } from "@/app/digital/actions";
import { cx } from "@/components/ui";
import { BUDGETS, BUDGET_LABEL, KINDS, KIND_LABEL, TIMINGS, TIMING_LABEL } from "@/lib/aanvragen/logic";

const field =
  "w-full rounded-lg border border-line-strong bg-ink px-3.5 text-[15px] text-text placeholder:text-faint hover:border-line-strong focus:border-accent focus:outline-none";
const label = "mb-1.5 block text-[14px] font-semibold text-text";

export function RequestForm() {
  const [state, action, pending] = useActionState<AanvraagState, FormData>(submitAanvraag, { status: "idle" });
  // Tijdstip van openen: te snel verzonden formulieren zijn bijna altijd bots.
  const [started] = useState(() => Date.now());

  if (state.status === "sent") {
    return (
      <div role="status" className="rounded-2xl border border-ok/40 bg-ok/10 p-6 text-center">
        <p className="font-display text-xl font-bold">Bedankt, je aanvraag is binnen!</p>
        <p className="mt-2 text-muted">Je krijgt antwoord op het e-mailadres dat je hebt opgegeven.</p>
      </div>
    );
  }

  const bad = (name: string) => state.status === "error" && state.field === name;

  return (
    <form action={action} className="space-y-4" noValidate={false}>
      <input type="hidden" name="started" value={started} />
      {/* Lokaas voor bots: mensen zien dit veld niet. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className={label}>Naam</label>
          <input id="name" name="name" required maxLength={120} autoComplete="name" className={cx(field, "h-11", bad("name") && "border-bad")} />
        </div>
        <div>
          <label htmlFor="email" className={label}>E-mailadres</label>
          <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" className={cx(field, "h-11", bad("email") && "border-bad")} />
        </div>
        <div>
          <label htmlFor="company" className={label}>Bedrijf (optioneel)</label>
          <input id="company" name="company" maxLength={120} autoComplete="organization" className={cx(field, "h-11")} />
        </div>
        <div>
          <label htmlFor="phone" className={label}>Telefoon (optioneel)</label>
          <input id="phone" name="phone" type="tel" maxLength={40} autoComplete="tel" className={cx(field, "h-11")} />
        </div>
      </div>

      <div>
        <label htmlFor="kind" className={label}>Wat wil je laten maken?</label>
        <select id="kind" name="kind" required defaultValue="" className={cx(field, "h-11", bad("kind") && "border-bad")}>
          <option value="" disabled>Kies een soort project</option>
          {KINDS.map((k) => (
            <option key={k} value={k}>{KIND_LABEL[k]}</option>
          ))}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="budget" className={label}>Budget</label>
          <select id="budget" name="budget" defaultValue="unknown" className={cx(field, "h-11")}>
            {BUDGETS.map((b) => (
              <option key={b} value={b}>{BUDGET_LABEL[b]}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="timing" className={label}>Wanneer wil je starten?</label>
          <select id="timing" name="timing" defaultValue="flexible" className={cx(field, "h-11")}>
            {TIMINGS.map((t) => (
              <option key={t} value={t}>{TIMING_LABEL[t]}</option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="description" className={label}>Beschrijf je project</label>
        <textarea
          id="description"
          name="description"
          required
          minLength={20}
          maxLength={4000}
          rows={6}
          placeholder="Wat moet het doen, voor wie, en heb je voorbeelden of een deadline?"
          className={cx(field, "py-3", bad("description") && "border-bad")}
        />
      </div>

      {state.status === "error" ? (
        <p role="alert" className="rounded-lg border border-bad/40 bg-bad/10 px-3 py-2 text-sm text-bad-text">{state.error}</p>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="press inline-flex h-12 w-full items-center justify-center rounded-lg bg-accent px-6 text-[15px] font-semibold text-accent-ink shadow-[0_8px_20px_-10px_var(--color-accent)] hover:bg-accent-hover disabled:opacity-60 sm:w-auto"
      >
        {pending ? "Bezig met versturen…" : "Aanvraag versturen"}
      </button>
      <p className="text-sm text-muted">Je gegevens gebruik ik alleen om op je aanvraag te antwoorden. Verplicht: naam, e-mailadres, soort project en beschrijving.</p>
    </form>
  );
}
