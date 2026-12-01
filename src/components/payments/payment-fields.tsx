import { cx } from "@/components/ui";
import { REPEATS, REPEAT_LABELS } from "@/lib/payments/logic";

export const fieldClass =
  "h-10 rounded-lg border border-line bg-ink px-3 text-[15px] text-text placeholder:text-faint hover:border-line-strong focus:border-accent focus:outline-none";

export function PaymentFields({
  idPrefix,
  defaults,
  autoFocus = false,
}: {
  idPrefix: string;
  defaults?: { name: string; amount: string; dueDate: string; repeat: string };
  autoFocus?: boolean;
}) {
  return (
    <>
      <div className="min-w-0 flex-1 basis-48">
        <label htmlFor={`${idPrefix}-name`} className="sr-only">
          Naam van de betaling
        </label>
        <input
          id={`${idPrefix}-name`}
          name="name"
          defaultValue={defaults?.name}
          maxLength={80}
          required
          autoComplete="off"
          autoFocus={autoFocus}
          placeholder="Naam, bv. Hosting Vercel"
          className={cx(fieldClass, "w-full")}
        />
      </div>
      <div className="w-28">
        <label htmlFor={`${idPrefix}-amount`} className="sr-only">
          Bedrag in euro (optioneel)
        </label>
        <input
          id={`${idPrefix}-amount`}
          name="amount"
          defaultValue={defaults?.amount}
          inputMode="decimal"
          maxLength={12}
          autoComplete="off"
          placeholder="€ bedrag"
          className={cx(fieldClass, "w-full")}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-date`} className="sr-only">
          Volgende betaaldatum
        </label>
        <input
          id={`${idPrefix}-date`}
          name="dueDate"
          type="date"
          required
          defaultValue={defaults?.dueDate}
          className={cx(fieldClass, "px-2 text-sm text-muted")}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-repeat`} className="sr-only">
          Herhaling
        </label>
        <select
          id={`${idPrefix}-repeat`}
          name="repeat"
          defaultValue={defaults?.repeat ?? "monthly"}
          className={fieldClass}
        >
          {REPEATS.map((r) => (
            <option key={r} value={r}>
              {REPEAT_LABELS[r]}
            </option>
          ))}
        </select>
      </div>
    </>
  );
}
