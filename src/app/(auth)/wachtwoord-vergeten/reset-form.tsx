"use client";

import { useActionState } from "react";
import { requestPasswordReset, type FormState } from "../actions";
import { Button, Field, FormMessage, Input } from "@/components/ui";

export function ResetForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(
    requestPasswordReset,
    {},
  );

  if (state.message) {
    return <FormMessage tone="info">{state.message}</FormMessage>;
  }

  return (
    <form action={action} className="space-y-4">
      <Field label="E-mailadres" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          autoFocus
        />
      </Field>
      {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
      <Button type="submit" disabled={pending} className="w-full">
        {pending ? "Bezig…" : "Stuur resetlink"}
      </Button>
    </form>
  );
}
