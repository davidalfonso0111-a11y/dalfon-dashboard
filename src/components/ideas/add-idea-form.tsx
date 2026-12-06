"use client";

import { useRef, useState, useTransition } from "react";
import { createIdea } from "@/app/(app)/ideeen/actions";
import { IconPlus } from "@/components/icons";
import { cx } from "@/components/ui";
import { ImagePicker } from "@/components/trading/image-picker";
import { fieldClass } from "@/components/trading/trade-form";

export function AddIdeaForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [image, setImage] = useState<File | null>(null);
  const [pickerKey, setPickerKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    if (image) fd.set("image", image);
    startTransition(async () => {
      const result = await createIdea(fd);
      if (result.ok) {
        formRef.current?.reset();
        setImage(null);
        setPickerKey((k) => k + 1);
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className={cx("space-y-3 card rounded-2xl border border-line bg-panel p-3", pending && "opacity-80")}
    >
      <p className="text-sm font-medium">Nieuw idee</p>
      <div>
        <label htmlFor="idea-title" className="sr-only">
          Titel
        </label>
        <input
          id="idea-title"
          name="title"
          autoComplete="off"
          required
          maxLength={120}
          placeholder="Titel van je idee"
          className={cx(fieldClass, "h-10 w-full")}
        />
      </div>
      <div>
        <label htmlFor="idea-body" className="sr-only">
          Uitleg (optioneel)
        </label>
        <textarea
          id="idea-body"
          name="body"
          rows={3}
          maxLength={4000}
          placeholder="Uitleg, details, wat je ervan verwacht… (optioneel)"
          className={cx(fieldClass, "w-full py-2")}
        />
      </div>
      <ImagePicker key={pickerKey} id="idea-image" onChange={setImage} />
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
        {pending ? "Bezig…" : "Idee toevoegen"}
      </button>
    </form>
  );
}
