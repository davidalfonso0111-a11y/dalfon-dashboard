"use client";

import { useActionState } from "react";
import { cancelLogin, verifyLoginCode } from "@/lib/mfa-actions";
import { Button, Field, FormMessage, Input } from "@/components/ui";

export function CodeForm() {
  const [state, action, pending] = useActionState(verifyLoginCode, {});
  return (
    <>
      <form action={action} className="space-y-4">
        <Field label="Code van 6 cijfers" htmlFor="code">
          <Input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus />
        </Field>
        {state.error ? <FormMessage tone="error">{state.error}</FormMessage> : null}
        <Button type="submit" disabled={pending} className="w-full">
          {pending ? "Controleren…" : "Bevestigen"}
        </Button>
      </form>
      <form action={cancelLogin} className="mt-5">
        <button type="submit" className="text-sm text-muted underline underline-offset-4 hover:text-text">
          Ander account
        </button>
      </form>
    </>
  );
}
