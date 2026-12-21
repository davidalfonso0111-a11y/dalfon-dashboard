"use client";

import { useId } from "react";

/**
 * iPhone-stijl schakelaar (51×31) met de tekst in een nette glazen box.
 * Echte switch voor schermlezers en toetsenbord: Spatie of Enter zet hem om.
 */
export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  description?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="dd-glass flex items-center justify-between gap-4 rounded-xl px-4 py-3">
      <div className="min-w-0">
        <p id={`${id}-l`} className="font-rajdhani text-[16px] font-semibold tracking-[0.04em] text-dd-text">
          {label}
        </p>
        {description ? (
          <p id={`${id}-d`} className="mt-0.5 text-[13px] leading-snug text-dd-muted">
            {description}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={`${id}-l`}
        aria-describedby={description ? `${id}-d` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={[
          "relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 disabled:opacity-50",
          checked ? "bg-dd-cyan shadow-[0_0_16px_-2px_rgb(0_229_255/0.7)]" : "bg-[rgb(122_147_168/0.32)]",
        ].join(" ")}
      >
        <span
          aria-hidden="true"
          className={[
            "absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_2px_6px_rgb(0_0_0/0.35)] transition-transform duration-200 ease-out",
            checked ? "translate-x-[20px]" : "translate-x-0",
          ].join(" ")}
        />
      </button>
    </div>
  );
}
