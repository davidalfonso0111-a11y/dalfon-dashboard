"use client";

import { parsePnlToCents } from "@/lib/trading/schema";

/**
 * Keuze TP of BE (bij winst) of SL of BE (bij verlies). Bij 0 valt er niets te kiezen: dat is altijd BE.
 * De kleur van de trade verandert niet; dit bepaalt alleen het label.
 */
export function OutcomeChoice({
  pnl,
  idPrefix,
  defaultBreakeven,
}: {
  pnl: string;
  idPrefix: string;
  defaultBreakeven: boolean;
}) {
  const cents = parsePnlToCents(pnl);
  if (cents === "invalid" || cents === 0) return null;
  const win = cents > 0;

  return (
    <fieldset>
      <legend className="mb-1 text-xs text-muted">Uitkomst van deze {win ? "winst" : "verlies"}</legend>
      <div className="inline-flex rounded-lg border border-line bg-ink p-0.5">
        {(
          [
            ["normal", win ? "TP" : "SL", win ? "Take profit" : "Stop loss"],
            ["be", "BE", "Breakeven"],
          ] as const
        ).map(([value, label, hint]) => (
          <label
            key={value}
            htmlFor={`${idPrefix}-${value}`}
            title={hint}
            className="flex h-9 min-w-16 cursor-pointer items-center justify-center rounded-md px-3 text-sm font-semibold text-muted has-[:checked]:bg-accent has-[:checked]:text-accent-ink has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent"
          >
            <input
              id={`${idPrefix}-${value}`}
              type="radio"
              name="outcome"
              value={value}
              defaultChecked={value === (defaultBreakeven ? "be" : "normal")}
              className="sr-only"
            />
            {label}
            <span className="sr-only"> ({hint})</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
