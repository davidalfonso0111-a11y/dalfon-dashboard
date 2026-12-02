"use client";

import { useState, useTransition } from "react";
import {
  deleteLink,
  deleteProject,
  renameProject,
  setProjectRepo,
  setProjectVercel,
  updateLink,
} from "@/app/(app)/projecten/actions";
import { IconPencil, IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { displayUrl, type ProjectLink } from "@/lib/projects/logic";
import { KIND_LABELS } from "@/lib/status/check-rules";
import { fieldClass, KindSelect } from "./forms";

const iconButton =
  "flex h-9 w-9 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-text disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-faint";

export function ProjectManage({
  id,
  name,
  githubRepo,
  canGithub,
  vercelId = null,
  vercelOptions = null,
}: {
  id: string;
  name: string;
  githubRepo: string | null;
  canGithub: boolean;
  /** Gekoppeld Vercel-project. */
  vercelId?: string | null;
  /** Je Vercel-projecten om uit te kiezen (null = Vercel niet ingesteld). */
  vercelOptions?: { id: string; name: string; taken: boolean }[] | null;
}) {
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="space-y-3">
      <form
        action={(fd) => run(() => renameProject(id, String(fd.get("name") ?? "")))}
        className="flex items-center gap-2"
      >
        <label htmlFor={`name-${id}`} className="sr-only">
          Naam van het project
        </label>
        <input
          id={`name-${id}`}
          name="name"
          defaultValue={name}
          maxLength={60}
          required
          className={cx(fieldClass, "min-w-0 flex-1")}
        />
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-lg bg-raised px-3.5 text-sm hover:bg-line disabled:opacity-60"
        >
          Naam opslaan
        </button>
      </form>

      {canGithub ? (
      <form
        action={(fd) => run(() => setProjectRepo(id, String(fd.get("repo") ?? "")))}
        className="flex items-center gap-2"
      >
        <label htmlFor={`repo-${id}`} className="sr-only">
          GitHub-repo (eigenaar/naam)
        </label>
        <input
          id={`repo-${id}`}
          name="repo"
          defaultValue={githubRepo ?? ""}
          maxLength={200}
          autoComplete="off"
          placeholder="GitHub-repo, bv. davidalfonso0111-a11y/dalfon-dashboard (leeg = geen)"
          className={cx(fieldClass, "min-w-0 flex-1")}
        />
        <button
          type="submit"
          disabled={pending}
          className="h-10 rounded-lg bg-raised px-3.5 text-sm hover:bg-line disabled:opacity-60"
        >
          Repo opslaan
        </button>
      </form>
      ) : null}

      {canGithub && vercelOptions ? (
        <form
          action={(fd) => run(() => setProjectVercel(id, String(fd.get("vercel") ?? "")))}
          className="flex items-center gap-2"
        >
          <label htmlFor={`vercel-${id}`} className="sr-only">
            Vercel-project
          </label>
          <select
            id={`vercel-${id}`}
            name="vercel"
            defaultValue={vercelId ?? ""}
            className={cx(fieldClass, "min-w-0 flex-1")}
          >
            <option value="">Geen Vercel-project</option>
            {vercelOptions.map((o) => (
              <option key={o.id} value={o.id} disabled={o.taken && o.id !== vercelId}>
                {o.name}
                {o.taken && o.id !== vercelId ? " (al gekoppeld)" : ""}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={pending}
            className="h-10 rounded-lg bg-raised px-3.5 text-sm hover:bg-line disabled:opacity-60"
          >
            Vercel koppelen
          </button>
        </form>
      ) : null}

      <div className="flex flex-wrap items-center gap-1">
        <div className="ml-auto">
          {confirming ? (
            <span className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => run(() => deleteProject(id))}
                disabled={pending}
                className="h-9 rounded-md border border-bad/50 px-3 text-[13px] text-bad hover:bg-bad/10"
              >
                Ja, project en onderdelen verwijderen
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                className="h-9 rounded-md px-3 text-[13px] text-muted hover:text-text"
              >
                Nee
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="h-9 rounded-md px-3 text-[13px] text-muted hover:bg-raised hover:text-bad"
            >
              Project verwijderen
            </button>
          )}
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function LinkManageRow({ link }: { link: ProjectLink }) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(fd: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await updateLink(
        link.id,
        String(fd.get("label") ?? ""),
        String(fd.get("url") ?? ""),
        String(fd.get("kind") ?? ""),
      );
      if (result.ok) setMode("view");
      else setError(result.error);
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteLink(link.id);
      if (!result.ok) {
        setError(result.error);
        setMode("view");
      }
    });
  }

  if (mode === "edit") {
    return (
      <li className="rounded-lg border border-line-strong bg-raised p-3">
        <form
          action={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") setMode("view");
          }}
          className="space-y-2"
        >
          <div className="grid gap-2 sm:grid-cols-[1fr_130px]">
            <div>
              <label htmlFor={`l-${link.id}`} className="sr-only">
                Naam
              </label>
              <input
                id={`l-${link.id}`}
                name="label"
                defaultValue={link.label}
                maxLength={40}
                required
                autoFocus
                className={fieldClass}
              />
            </div>
            <div>
              <label htmlFor={`k-${link.id}`} className="sr-only">
                Type
              </label>
              <KindSelect id={`k-${link.id}`} defaultValue={link.kind} />
            </div>
          </div>
          <div>
            <label htmlFor={`u-${link.id}`} className="sr-only">
              Adres
            </label>
            <input
              id={`u-${link.id}`}
              name="url"
              type="url"
              inputMode="url"
              defaultValue={link.url}
              maxLength={500}
              required
              className={fieldClass}
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink disabled:opacity-60"
            >
              Opslaan
            </button>
            <button
              type="button"
              onClick={() => setMode("view")}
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

  return (
    <li className={cx("flex items-center gap-2 py-1.5", pending && "opacity-70")}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14px]">
          {link.label}
          {link.label.trim().toLowerCase() !== KIND_LABELS[link.kind].toLowerCase() ? (
            <span className="ml-2 text-xs text-faint">{KIND_LABELS[link.kind]}</span>
          ) : null}
        </p>
        <p className="truncate text-xs text-muted">{displayUrl(link.url)}</p>
        {error ? <p className="mt-1 text-sm text-bad">{error}</p> : null}
      </div>
      {mode === "confirm" ? (
        <span className="flex shrink-0 items-center gap-1">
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
        </span>
      ) : (
        <span className="flex shrink-0 items-center">
          <button
            type="button"
            onClick={() => setMode("edit")}
            aria-label={`Bewerk ${link.label}`}
            className={iconButton}
          >
            <IconPencil width={17} height={17} />
          </button>
          <button
            type="button"
            onClick={() => setMode("confirm")}
            aria-label={`Verwijder ${link.label}`}
            className={cx(iconButton, "hover:text-bad")}
          >
            <IconTrash width={17} height={17} />
          </button>
        </span>
      )}
    </li>
  );
}
