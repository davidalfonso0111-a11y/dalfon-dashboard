"use client";

import { useId, useState } from "react";
import { cx } from "@/components/ui";

/**
 * Schuifschakelaar in iPhone-stijl, met de tekst in een eigen vak. Geen gewoon vinkje.
 * Stuurt `name=on` mee in het formulier als hij aan staat, anders een lege waarde.
 */
export function SwitchField({
  name,
  label,
  hint,
  defaultChecked = false,
  onChange,
}: {
  name: string;
  label: string;
  hint?: string;
  defaultChecked?: boolean;
  onChange?: (on: boolean) => void;
}) {
  const [on, setOn] = useState(defaultChecked);
  const labelId = useId();

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-line bg-panel px-4 py-3">
      <div className="min-w-0">
        <p id={labelId} className="text-sm font-medium text-text">
          {label}
        </p>
        {hint ? <p className="mt-0.5 text-xs text-muted">{hint}</p> : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-labelledby={labelId}
        onClick={() => {
          setOn(!on);
          onChange?.(!on);
        }}
        className={cx(
          "relative h-8 w-14 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
          on ? "bg-accent" : "bg-line-strong",
        )}
      >
        <span
          className={cx(
            "absolute left-1 top-1 size-6 rounded-full bg-white shadow-md transition-transform duration-200",
            on && "translate-x-6",
          )}
        />
      </button>
      <input type="hidden" name={name} value={on ? "on" : ""} />
    </div>
  );
}
