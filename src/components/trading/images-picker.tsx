"use client";

import { useRef, useState } from "react";
import { cx } from "@/components/ui";
import { shrink } from "./shrink-image";

type Item = { key: string; file: File; url: string };

/**
 * Kiest één of meer afbeeldingen, verkleint ze en geeft de lijst door.
 * De bestanden verlaten je toestel pas bij "Opslaan". `max` = hoeveel er nog bij mogen.
 */
export function ImagesPicker({
  id,
  max,
  onChange,
}: {
  id: string;
  max: number;
  onChange: (files: File[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function commit(next: Item[]) {
    setItems(next);
    onChange(next.map((i) => i.file));
  }

  function remove(key: string) {
    const gone = items.find((i) => i.key === key);
    if (gone) URL.revokeObjectURL(gone.url);
    commit(items.filter((i) => i.key !== key));
    setError(null);
  }

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const picked = Array.from(event.target.files ?? []);
    if (inputRef.current) inputRef.current.value = "";
    if (picked.length === 0) return;

    setError(null);
    setBusy(true);
    const room = Math.max(0, max - items.length);
    const next = [...items];
    let skipped = 0;
    let failed = false;

    for (const file of picked) {
      if (next.length - items.length >= room) {
        skipped++;
        continue;
      }
      try {
        const small = await shrink(file);
        next.push({ key: crypto.randomUUID(), file: small, url: URL.createObjectURL(small) });
      } catch {
        failed = true;
      }
    }
    commit(next);
    setBusy(false);

    if (failed) setError("Een afbeelding kon niet gebruikt worden. Kies een JPG, PNG of WEBP.");
    else if (skipped > 0) setError(`Er passen maximaal ${max} afbeeldingen bij deze trade.`);
  }

  const full = items.length >= max;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label
          htmlFor={id}
          className={cx(
            "inline-flex h-10 items-center rounded-lg border border-line bg-ink px-3 text-sm text-muted",
            full || busy ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:border-line-strong hover:text-text",
          )}
        >
          {busy
            ? "Verkleinen…"
            : full
              ? "Maximum bereikt"
              : items.length > 0
                ? "Meer afbeeldingen toevoegen"
                : "Afbeeldingen toevoegen"}
        </label>
        <input
          ref={inputRef}
          id={id}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          onChange={onPick}
          disabled={full || busy}
          className="sr-only"
        />
        {max > 0 ? (
          <span className="text-xs text-faint">
            {items.length} van max. {max}
          </span>
        ) : null}
      </div>
      {items.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {items.map((item, index) => (
            <li key={item.key} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt={`Voorbeeld van gekozen afbeelding ${index + 1}`}
                className="h-24 rounded-lg border border-line"
              />
              <button
                type="button"
                onClick={() => remove(item.key)}
                aria-label={`Afbeelding ${index + 1} weghalen`}
                className="absolute right-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-ink/85 text-sm text-text hover:bg-bad hover:text-white"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
