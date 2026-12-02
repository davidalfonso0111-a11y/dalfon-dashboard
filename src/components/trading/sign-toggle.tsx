"use client";

import { flipSign } from "@/lib/trading/logic";

/** Knop ± naast het resultaatveld: op gsm heeft het cijfertoetsenbord vaak geen minteken. */
export function SignToggle({
  value,
  onChange,
  inputId,
  plusLabel = "Maak er winst van (min weg)",
  minusLabel = "Maak er verlies van (min ervoor)",
}: {
  value: string;
  onChange: (next: string) => void;
  inputId: string;
  plusLabel?: string;
  minusLabel?: string;
}) {
  const negative = value.trim().startsWith("-");
  return (
    <button
      type="button"
      onClick={() => {
        onChange(flipSign(value));
        // Focus terug in het veld, zodat je meteen verder typt.
        document.getElementById(inputId)?.focus();
      }}
      aria-label={negative ? plusLabel : minusLabel}
      aria-pressed={negative}
      title="Plus of min"
      className="h-10 w-12 shrink-0 rounded-lg border border-line bg-raised text-lg font-semibold text-text hover:border-line-strong"
    >
      ±
    </button>
  );
}
