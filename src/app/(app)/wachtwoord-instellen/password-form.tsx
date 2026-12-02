"use client";

import Link from "next/link";
import { useActionState } from "react";
import { setPassword, type PasswordState } from "../actions";
import { Button, Field, FormMessage, Input } from "@/components/ui";

export function PasswordForm() {
  const [state, action, pending] = useActionState<PasswordState, FormData>(
    setPassword,
    {},
  );

  if (state.done) {
    return (
      <div className="space-y-4">
        <FormMessage tone="info">Je nieuwe wachtwoord is opgeslagen.</FormMessage>
        <Link href="/" className="text-sm text-accent-soft underline underline-offset-4">
          Naar Vandaag
        </Link>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4">
      <Field label="Nieuw wachtwoord" htmlFor="password">
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
          autoFocus
        />
      </Field>
      <Field label="Herhaal wachtwoord" htmlFor="confirm">
        <Input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          minLength={12}
          required
        />
      </Field>
      {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Bezig met opslaan…" : "Wachtwoord opslaan"}
      </Button>
    </form>
  );
}
