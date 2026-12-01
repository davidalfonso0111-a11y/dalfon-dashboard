"use client";

import { useRef, useState } from "react";
import { cx } from "@/components/ui";
import { shrink } from "./shrink-image";

/**
 * Kiest een afbeelding, verkleint ze en geeft het resultaat door.
 * Het bestand verlaat je toestel pas bij "Opslaan".
 */
export function ImagePicker({
  id,
  onChange,
  label = "Afbeelding toevoegen",
}: {
  id: string;
  onChange: (file: File | null) => void;
  label?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function clear() {
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    setError(null);
    onChange(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const small = await shrink(file);
      if (preview) URL.revokeObjectURL(preview);
      setPreview(URL.createObjectURL(small));
      onChange(small);
    } catch {
      clear();
      setError("Deze afbeelding kan niet gebruikt worden. Kies een JPG, PNG of WEBP.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <label
          htmlFor={id}
          className={cx(
            "inline-flex h-10 cursor-pointer items-center rounded-lg border border-line bg-ink px-3 text-sm text-muted hover:border-line-strong hover:text-text",
            busy && "opacity-60",
          )}
        >
          {busy ? "Verkleinen…" : preview ? "Andere afbeelding" : label}
        </label>
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={onPick}
          className="sr-only"
        />
        {preview ? (
          <button
            type="button"
            onClick={clear}
            className="h-10 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-bad"
          >
            Weghalen
          </button>
        ) : null}
      </div>
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="Voorbeeld van de gekozen afbeelding" className="max-h-40 rounded-lg border border-line" />
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
