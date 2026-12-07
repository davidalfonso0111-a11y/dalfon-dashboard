"use client";

import { useState, useTransition } from "react";
import { deleteIdea, setIdeaStatus, updateIdea } from "@/app/(app)/ideeen/actions";
import Link from "next/link";
import { IconPencil, IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { ImagePicker } from "@/components/trading/image-picker";
import { fieldClass } from "@/components/trading/trade-form";
import { formatDateTime } from "@/lib/dates";
import { STATUS_LABEL, STATUSES, type Idea } from "@/lib/ideas/logic";

const LONG_TEXT = 90;

export function IdeaCard({
  idea,
  projectName = null,
  canProjects = false,
  stripColor,
  draggable = false,
  dragging = false,
  onDragStart,
  onDragEnd,
}: {
  idea: Idea;
  /** Naam van het project dat uit dit idee ontstond (of null). */
  projectName?: string | null;
  canProjects?: boolean;
  /** Kleurstrip bovenaan (per status). */
  stripColor?: string;
  /** Kan versleept worden naar een andere kolom (Kanban). */
  draggable?: boolean;
  dragging?: boolean;
  onDragStart?: () => void;
  onDragEnd?: () => void;
}) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm-delete">("view");
  const [expanded, setExpanded] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [dropImage, setDropImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    fd.set("id", idea.id);
    if (image) fd.set("image", image);
    if (dropImage && !image) fd.set("removeImage", "1");
    setError(null);
    startTransition(async () => {
      const result = await updateIdea(fd);
      if (result.ok) {
        setMode("view");
        setImage(null);
        setDropImage(false);
      } else {
        setError(result.error);
      }
    });
  }

  function changeStatus(status: string) {
    setError(null);
    startTransition(async () => {
      const result = await setIdeaStatus(idea.id, status);
      if (!result.ok) setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteIdea(idea.id);
      if (!result.ok) {
        setError(result.error);
        setMode("view");
      }
    });
  }

  if (mode === "edit") {
    return (
      <li className="rounded-xl border border-line-strong bg-raised p-3">
        <form
          onSubmit={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") setMode("view");
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor={`title-${idea.id}`} className="sr-only">
              Titel
            </label>
            <input
              id={`title-${idea.id}`}
              name="title"
              defaultValue={idea.title}
              autoComplete="off"
              required
              autoFocus
              maxLength={120}
              className={cx(fieldClass, "h-10 w-full")}
            />
          </div>
          <div>
            <label htmlFor={`body-${idea.id}`} className="sr-only">
              Uitleg
            </label>
            <textarea
              id={`body-${idea.id}`}
              name="body"
              defaultValue={idea.body ?? ""}
              rows={4}
              maxLength={4000}
              placeholder="Uitleg (optioneel)"
              className={cx(fieldClass, "w-full py-2")}
            />
          </div>
          {idea.image_path && !dropImage && !image ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/ideeen/image/${idea.id}`} alt="Huidige afbeelding" className="h-16 rounded-md border border-line" />
              <button
                type="button"
                onClick={() => setDropImage(true)}
                className="h-9 rounded-md px-3 text-[13px] text-muted hover:bg-panel hover:text-bad"
              >
                Afbeelding verwijderen
              </button>
            </div>
          ) : null}
          {dropImage && !image ? (
            <p className="text-sm text-muted">
              De afbeelding wordt verwijderd bij opslaan.{" "}
              <button type="button" onClick={() => setDropImage(false)} className="underline">
                Toch houden
              </button>
            </p>
          ) : null}
          <ImagePicker
            id={`img-${idea.id}`}
            onChange={setImage}
            label={idea.image_path ? "Andere afbeelding" : "Afbeelding toevoegen"}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60"
            >
              {pending ? "Bezig…" : "Opslaan"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("view");
                setImage(null);
                setDropImage(false);
              }}
              className="h-10 rounded-lg px-3 text-sm text-muted hover:bg-panel hover:text-text"
            >
              Annuleren
            </button>
          </div>
        </form>
        {error ? <p className="mt-2 text-sm text-bad">{error}</p> : null}
      </li>
    );
  }

  const long = (idea.body?.length ?? 0) > LONG_TEXT;

  return (
    <li
      draggable={draggable && mode === "view"}
      onDragStart={(e) => {
        e.dataTransfer.setData("text/plain", idea.id);
        e.dataTransfer.effectAllowed = "move";
        onDragStart?.();
      }}
      onDragEnd={onDragEnd}
      className={cx(
        "group card relative overflow-hidden rounded-2xl border border-line bg-panel p-4 pt-[18px]",
        draggable && "cursor-grab active:cursor-grabbing",
        dragging && "rotate-[1.5deg] scale-[1.02] border-accent opacity-90 shadow-[0_30px_60px_-18px_rgb(0_0_0/0.6)]",
        pending && "opacity-70",
      )}
    >
      {stripColor ? (
        <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[3px]" style={{ background: stripColor }} />
      ) : null}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="break-words font-display text-[15.5px] font-semibold leading-snug tracking-[-0.005em]">{idea.title}</h3>
          <p className="mt-0.5 font-mono text-[11.5px] text-faint">{formatDateTime(idea.created_at)}</p>
          {projectName ? (
            <Link
              href="/projecten"
              className="pill mt-2 bg-accent/14 text-accent-soft hover:bg-accent/25"
            >
              Project: {projectName}
            </Link>
          ) : canProjects && idea.status !== "dropped" ? (
            <Link
              href={`/projecten?idee=${idea.id}#idee-${idea.id}`}
              className="pill mt-2 border border-line-strong text-muted hover:border-accent hover:text-text"
            >
              Maak er een project van
            </Link>
          ) : null}
        </div>

        {mode === "confirm-delete" ? (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={remove}
              disabled={pending}
              className="h-8 rounded-md border border-bad/50 px-2.5 text-[13px] text-bad hover:bg-bad/10"
            >
              Verwijderen
            </button>
            <button
              type="button"
              onClick={() => setMode("view")}
              className="h-8 rounded-md px-2.5 text-[13px] text-muted hover:text-text"
            >
              Nee
            </button>
          </div>
        ) : (
          <div className="flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              onClick={() => setMode("edit")}
              aria-label={`Bewerk idee: ${idea.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-text"
            >
              <IconPencil width={17} height={17} />
            </button>
            <button
              type="button"
              onClick={() => setMode("confirm-delete")}
              aria-label={`Verwijder idee: ${idea.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad"
            >
              <IconTrash width={17} height={17} />
            </button>
          </div>
        )}
      </div>

      {idea.body ? (
        <div className="mt-2">
          <p
            className={cx(
              "whitespace-pre-wrap break-words text-[13.5px] leading-snug text-muted",
              !expanded && "line-clamp-2",
            )}
          >
            {idea.body}
          </p>
          {long || (idea.body?.includes("\n") ?? false) ? (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-1 text-[13px] text-muted underline decoration-line underline-offset-4 hover:text-text"
            >
              {expanded ? "Minder tonen" : "Meer tonen"}
            </button>
          ) : null}
        </div>
      ) : null}

      {idea.image_path ? (
        <a
          href={`/ideeen/image/${idea.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/ideeen/image/${idea.id}`}
            alt={`Afbeelding bij: ${idea.title}`}
            loading="lazy"
            className="max-h-48 max-w-full rounded-lg border border-line"
          />
          <span className="sr-only">(opent in een nieuw tabblad)</span>
        </a>
      ) : null}

      <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
        <label htmlFor={`status-${idea.id}`} className="text-xs text-muted">
          Status
        </label>
        <select
          id={`status-${idea.id}`}
          value={idea.status}
          disabled={pending}
          onChange={(e) => changeStatus(e.target.value)}
          className={cx(fieldClass, "!h-8 !rounded-full py-0 text-[12.5px] font-semibold")}
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABEL[s]}
            </option>
          ))}
        </select>
      </div>
      {error ? <p className="mt-2 text-sm text-bad">{error}</p> : null}
    </li>
  );
}
