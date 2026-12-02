"use client";

import { useRef, useState, useTransition } from "react";
import { setProjectProgress } from "@/app/(app)/projecten/actions";
import { cx } from "@/components/ui";

/** Schuifbalk voor de voortgang (0–100 %). Slaat op zodra je loslaat. */
export function ProgressSlider({ id, name, value }: { id: string; name: string; value: number }) {
  const [current, setCurrent] = useState(value);
  const [saved, setSaved] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const last = useRef(value);

  function commit() {
    if (current === last.current) return;
    const next = current;
    setError(null);
    startTransition(async () => {
      const result = await setProjectProgress(id, next);
      if (result.ok) {
        last.current = next;
        setSaved(next);
      } else {
        setError(result.error);
        setCurrent(last.current);
      }
    });
  }

  const inputId = `progress-${id}`;
  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-medium text-muted">
          Voortgang
        </label>
        <span className="flex items-baseline gap-2">
          {pending ? <span className="text-xs text-faint">Opslaan…</span> : null}
          {!pending && saved === current && current !== value ? (
            <span role="status" className="text-xs text-ok">
              Opgeslagen
            </span>
          ) : null}
          <span className={cx("font-display text-lg font-bold tabular-nums", current >= 100 ? "text-ok" : "text-text")}>
            {current}%
          </span>
        </span>
      </div>
      <input
        id={inputId}
        type="range"
        min={0}
        max={100}
        step={5}
        value={current}
        aria-label={`Voortgang van ${name}`}
        aria-valuetext={`${current} procent`}
        onChange={(e) => setCurrent(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="progress-range w-full"
        style={{ ["--value" as string]: `${current}%` }}
      />
      {error ? (
        <p role="alert" className="mt-1 text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </div>
  );
}
