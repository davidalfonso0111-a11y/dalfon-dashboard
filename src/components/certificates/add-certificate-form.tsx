"use client";

import { useRef, useState, useTransition } from "react";
import { createCertificate } from "@/app/(app)/trading/certificaten/actions";
import { IconPlus } from "@/components/icons";
import { cx } from "@/components/ui";
import { todayISO } from "@/lib/dates";
import { ImagePicker } from "@/components/trading/image-picker";
import { fieldClass } from "@/components/trading/trade-form";

export function AddCertificateForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [image, setImage] = useState<File | null>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    if (image) fd.set("image", image);
    startTransition(async () => {
      const result = await createCertificate(fd);
      if (result.ok) {
        formRef.current?.reset();
        const d = formRef.current?.elements.namedItem("date");
        if (d instanceof HTMLInputElement) d.value = todayISO();
        setImage(null);
        setPickerKey((k) => k + 1);
        setError(null);
        setOpen(false);
      } else {
        setError(result.error);
      }
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-expanded={false}
        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line bg-panel px-3.5 text-sm font-medium hover:bg-raised"
      >
        <IconPlus width={18} height={18} />
        Certificaat toevoegen
      </button>
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className={cx("space-y-3 card rounded-2xl border border-line bg-panel p-3", pending && "opacity-80")}
    >
      <p className="text-sm font-medium">Nieuw certificaat</p>
      <div>
        <label htmlFor="cert-title" className="sr-only">
          Titel
        </label>
        <input
          id="cert-title"
          name="title"
          autoComplete="off"
          required
          maxLength={120}
          placeholder="Titel van het certificaat"
          className={cx(fieldClass, "h-10 w-full")}
        />
      </div>
      <div>
        <label htmlFor="cert-date" className="mb-1 block text-xs text-muted">
          Datum
        </label>
        <input
          id="cert-date"
          name="date"
          type="date"
          required
          min="2000-01-01"
          max="2100-12-31"
          defaultValue={todayISO()}
          className={cx(fieldClass, "h-10")}
        />
      </div>
      <div>
        <label htmlFor="cert-body" className="sr-only">
          Tekst (optioneel)
        </label>
        <textarea
          id="cert-body"
          name="body"
          rows={3}
          maxLength={2000}
          placeholder="Tekst bij het certificaat (optioneel)"
          className={cx(fieldClass, "w-full py-2")}
        />
      </div>
      <ImagePicker key={pickerKey} id="cert-image" onChange={setImage} />
      {error ? (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
      >
        <IconPlus width={18} height={18} />
        {pending ? "Bezig…" : "Certificaat toevoegen"}
      </button>
      <button
        type="button"
        onClick={() => {
          setOpen(false);
          setError(null);
        }}
        className="ml-2 h-10 rounded-lg px-3 text-sm text-muted hover:bg-raised hover:text-text"
      >
        Annuleren
      </button>
    </form>
  );
}
