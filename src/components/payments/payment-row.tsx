"use client";

import { useState, useTransition } from "react";
import {
  deletePayment,
  setPaymentPaid,
  updatePayment,
} from "@/app/(app)/betalingen/actions";
import { IconCheck, IconPencil, IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { formatDateTime } from "@/lib/dates";
import {
  centsToInput,
  formatEuro,
  isOpen,
  paymentDueLabel,
  REPEAT_LABELS,
  type Payment,
  type PaymentTone,
} from "@/lib/payments/logic";
import { PaymentFields } from "./payment-fields";

const toneClass: Record<PaymentTone, string> = {
  overdue: "text-bad",
  today: "text-warn",
  soon: "text-warn",
  later: "text-muted",
};

/** compact = zoals op Vandaag: alleen "betaald" afvinken, geen bewerken of verwijderen. */
export function PaymentRow({
  payment,
  today,
  compact = false,
  hideAmount = false,
}: {
  payment: Payment;
  today: string;
  compact?: boolean;
  /** Op Overzicht: geen bedragen in beeld. */
  hideAmount?: boolean;
}) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm-delete">("view");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const open = isOpen(payment);
  const recurring = payment.repeat !== "none";

  function markPaid(paid: boolean) {
    setError(null);
    startTransition(async () => {
      const result = await setPaymentPaid(payment.id, paid);
      if (!result.ok) setError(result.error);
    });
  }

  function save(fd: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await updatePayment(
        payment.id,
        String(fd.get("name") ?? ""),
        String(fd.get("amount") ?? ""),
        String(fd.get("dueDate") ?? ""),
        String(fd.get("repeat") ?? ""),
      );
      if (result.ok) setMode("view");
      else setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deletePayment(payment.id);
      if (!result.ok) {
        setError(result.error);
        setMode("view");
      }
    });
  }

  if (mode === "edit") {
    return (
      <li className="rounded-xl border border-line-strong bg-raised p-3">
        <form
          action={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") setMode("view");
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <PaymentFields
            idPrefix={`edit-${payment.id}`}
            autoFocus
            defaults={{
              name: payment.name,
              amount: centsToInput(payment.amount_cents),
              dueDate: payment.due_date,
              repeat: payment.repeat,
            }}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink disabled:opacity-60"
            >
              Opslaan
            </button>
            <button
              type="button"
              onClick={() => setMode("view")}
              className="h-10 rounded-lg px-3 text-sm text-muted hover:bg-panel hover:text-text"
            >
              Annuleren
            </button>
          </div>
        </form>
        {error ? <p className="mt-2 text-sm text-bad">{error}</p> : null}
      </li>
    );
  }

  const label = paymentDueLabel(payment.due_date, today);

  return (
    <li
      className={cx(
        "group flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-panel",
        pending && "opacity-70",
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={!open}
        aria-label={
          open
            ? `Markeer "${payment.name}" als betaald`
            : `Markeer "${payment.name}" als niet betaald`
        }
        onClick={() => markPaid(open)}
        disabled={pending}
        className={cx(
          "mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors",
          !open
            ? "border-ok bg-ok text-ink"
            : "border-line-strong text-transparent hover:border-ok hover:text-ok/60",
        )}
      >
        <IconCheck width={14} height={14} strokeWidth={2.5} />
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={cx(
            "break-words text-[15px] leading-snug",
            !open && "text-muted line-through decoration-faint",
          )}
        >
          {payment.name}
        </p>
        {!open && payment.paid_at ? (
          <p className="mt-0.5 text-xs text-faint">Betaald {formatDateTime(payment.paid_at)}</p>
        ) : (
          <p className={cx("mt-0.5 text-[13px]", toneClass[label.tone])}>{label.text}</p>
        )}
        {open && recurring && !compact ? (
          <p className="mt-0.5 text-xs text-faint">
            {REPEAT_LABELS[payment.repeat]}
            {payment.paid_at ? ` · laatst betaald ${formatDateTime(payment.paid_at)}` : ""}
          </p>
        ) : null}
        {error ? <p className="mt-1 text-sm text-bad">{error}</p> : null}
      </div>

      {payment.amount_cents !== null && !hideAmount ? (
        <p
          className={cx(
            "shrink-0 text-[15px] font-medium tabular-nums",
            !open && "text-muted",
          )}
        >
          {formatEuro(payment.amount_cents)}
        </p>
      ) : null}

      {compact ? null : mode === "confirm-delete" ? (
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={remove}
            disabled={pending}
            className="h-8 rounded-md border border-bad/50 px-2.5 text-[13px] text-bad hover:bg-bad/10"
          >
            Verwijderen
          </button>
          <button
            type="button"
            onClick={() => setMode("view")}
            className="h-8 rounded-md px-2.5 text-[13px] text-muted hover:text-text"
          >
            Nee
          </button>
        </div>
      ) : (
        <div className="flex shrink-0 items-center gap-0.5 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          {open ? (
            <button
              type="button"
              onClick={() => setMode("edit")}
              aria-label={`Bewerk "${payment.name}"`}
              className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-text"
            >
              <IconPencil width={17} height={17} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setMode("confirm-delete")}
            aria-label={`Verwijder "${payment.name}"`}
            className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad"
          >
            <IconTrash width={17} height={17} />
          </button>
        </div>
      )}
    </li>
  );
}
