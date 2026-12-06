"use client";

import { useRef, useState, useTransition } from "react";
import { createUser } from "@/app/(app)/gebruikers/actions";
import { cx } from "@/components/ui";
import { fieldClass } from "@/components/trading/trade-form";
import { FeatureCheckboxes } from "./feature-checkboxes";
import { PasswordField } from "./password-field";

export function CreateUserForm() {
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  function submit(formData: FormData) {
    setError(null);
    setCreated(null);
    const email = String(formData.get("email") ?? "");
    startTransition(async () => {
      const result = await createUser(formData);
      if (result.ok) {
        setCreated(email);
        setFormKey((k) => k + 1); // leeg formulier
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <details className="group card rounded-2xl border border-line bg-panel">
      <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 text-[15px] font-medium [&::-webkit-details-marker]:hidden">
        Gebruiker toevoegen
      </summary>
      <form key={formKey} ref={formRef} action={submit} className="space-y-4 border-t border-line p-4">
        <div>
          <label htmlFor="new-email" className="mb-1 block text-xs text-muted">
            E-mailadres
          </label>
          <input
            id="new-email"
            name="email"
            type="email"
            required
            maxLength={254}
            autoComplete="off"
            className={cx(fieldClass, "h-10 w-full")}
          />
        </div>
        <PasswordField id="new-password" label="Tijdelijk wachtwoord" />
        <FeatureCheckboxes defaultChecked={[]} idPrefix="new" />
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
        >
          {pending ? "Bezig…" : "Gebruiker aanmaken"}
        </button>
        {error ? <p role="alert" className="text-sm text-bad-text">{error}</p> : null}
      </form>
      {created ? (
        <p role="status" className="border-t border-line px-4 py-3 text-sm text-ok">
          Gebruiker {created} is aangemaakt. Geef het wachtwoord zelf door.
        </p>
      ) : null}
    </details>
  );
}
