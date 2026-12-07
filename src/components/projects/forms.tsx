"use client";

import { useRef, useState, useTransition } from "react";
import { addLink, createProject } from "@/app/(app)/projecten/actions";
import { IconPlus } from "@/components/icons";
import { cx } from "@/components/ui";
import { KIND_LABELS, LINK_KINDS } from "@/lib/status/check-rules";

export const fieldClass =
  "h-10 w-full rounded-lg border border-line bg-ink px-3 text-[15px] text-text placeholder:text-faint hover:border-line-strong focus:border-accent focus:outline-none";

export function KindSelect({
  name = "kind",
  defaultValue = "website",
  id,
}: {
  name?: string;
  defaultValue?: string;
  id?: string;
}) {
  return (
    <select id={id} name={name} defaultValue={defaultValue} className={fieldClass}>
      {LINK_KINDS.map((k) => (
        <option key={k} value={k}>
          {KIND_LABELS[k]}
        </option>
      ))}
    </select>
  );
}

export function AddProjectForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await createProject(null, formData);
      if (result.ok) {
        formRef.current?.reset();
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div>
      <form
        ref={formRef}
        onSubmit={onSubmit}
        className={cx(
          "flex items-center gap-2 card rounded-2xl border border-line bg-panel p-2 focus-within:border-line-strong",
          pending && "opacity-80",
        )}
      >
        <label htmlFor="new-project-name" className="sr-only">
          Naam van het project
        </label>
        <input
          id="new-project-name"
          name="name"
          maxLength={60}
          autoComplete="off"
          required
          placeholder="Nieuw project…"
          className="h-10 min-w-0 flex-1 bg-transparent px-2 text-[15px] text-text placeholder:text-faint focus:outline-none"
        />
        <label htmlFor="new-project-scope" className="sr-only">
          Soort project
        </label>
        <select
          id="new-project-scope"
          name="scope"
          defaultValue="internal"
          className="h-10 shrink-0 rounded-lg border border-line bg-ink px-2 text-sm text-text"
        >
          <option value="internal">Intern</option>
          <option value="external">Extern</option>
        </select>
        <button
          type="submit"
          disabled={pending}
          aria-label="Project toevoegen"
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
        >
          <IconPlus width={18} height={18} />
          Toevoegen
        </button>
      </form>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AddLinkForm({ projectId }: { projectId: string }) {
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await addLink(
        projectId,
        String(fd.get("label") ?? ""),
        String(fd.get("url") ?? ""),
        String(fd.get("kind") ?? ""),
      );
      if (result.ok) {
        formRef.current?.reset();
        setError(null);
      } else {
        setError(result.error);
      }
    });
  }

  const uid = `add-${projectId}`;
  return (
    <form
      ref={formRef}
      onSubmit={onSubmit}
      className={cx("space-y-3", pending && "opacity-80")}
    >
      <p className="text-sm font-medium">Onderdeel toevoegen</p>
      <div className="grid gap-2 sm:grid-cols-[1fr_130px]">
        <div>
          <label htmlFor={`${uid}-label`} className="sr-only">
            Naam
          </label>
          <input
            id={`${uid}-label`}
            name="label"
            maxLength={40}
            required
            autoComplete="off"
            placeholder="Naam, bv. Website"
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor={`${uid}-kind`} className="sr-only">
            Type
          </label>
          <KindSelect id={`${uid}-kind`} />
        </div>
      </div>
      <div>
        <label htmlFor={`${uid}-url`} className="sr-only">
          Adres
        </label>
        <input
          id={`${uid}-url`}
          name="url"
          type="url"
          inputMode="url"
          maxLength={500}
          required
          autoComplete="off"
          placeholder="https://jouwsite.be"
          className={fieldClass}
        />
        <p className="mt-1.5 text-xs text-muted">
          Bij het type n8n wordt automatisch <span className="text-text">/healthz</span> gecontroleerd.
        </p>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="h-10 rounded-lg bg-raised px-4 text-sm hover:bg-line disabled:opacity-60"
      >
        {pending ? "Bezig…" : "Toevoegen"}
      </button>
    </form>
  );
}
