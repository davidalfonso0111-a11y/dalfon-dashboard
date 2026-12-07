"use client";

import { useRef, useState, useTransition } from "react";
import { createPayment } from "@/app/(app)/betalingen/actions";
import { IconPlus } from "@/components/icons";
import { cx } from "@/components/ui";
import { PaymentFields } from "./payment-fields";

export function AddPaymentForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await createPayment(
        String(fd.get("name") ?? ""),
        String(fd.get("amount") ?? ""),
        String(fd.get("dueDate") ?? ""),
        String(fd.get("repeat") ?? ""),
      );
      if (result.ok) {
        formRef.current?.reset();
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div>
      <form
        ref={formRef}
        onSubmit={onSubmit}
        className={cx(
          "flex flex-wrap items-center gap-2 card rounded-2xl border border-line bg-panel p-2 focus-within:border-line-strong",
          pending && "opacity-80",
        )}
      >
        <PaymentFields idPrefix="new-payment" />
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
        >
          <IconPlus width={18} height={18} />
          Toevoegen
        </button>
      </form>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
