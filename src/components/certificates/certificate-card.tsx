"use client";

import { useState, useTransition } from "react";
import { deleteCertificate, updateCertificate } from "@/app/(app)/trading/certificaten/actions";
import { IconPencil, IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { ImagePicker } from "@/components/trading/image-picker";
import { fieldClass } from "@/components/trading/trade-form";
import { formatCertDate, type Certificate } from "@/lib/certificates/logic";

const LONG_TEXT = 220;

export function CertificateCard({ cert }: { cert: Certificate }) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm-delete">("view");
  const [expanded, setExpanded] = useState(false);
  const [image, setImage] = useState<File | null>(null);
  const [dropImage, setDropImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    fd.set("id", cert.id);
    if (image) fd.set("image", image);
    if (dropImage && !image) fd.set("removeImage", "1");
    setError(null);
    startTransition(async () => {
      const result = await updateCertificate(fd);
      if (result.ok) {
        setMode("view");
        setImage(null);
        setDropImage(false);
      } else {
        setError(result.error);
      }
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteCertificate(cert.id);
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
            <label htmlFor={`title-${cert.id}`} className="sr-only">
              Titel
            </label>
            <input
              id={`title-${cert.id}`}
              name="title"
              defaultValue={cert.title}
              autoComplete="off"
              required
              autoFocus
              maxLength={120}
              className={cx(fieldClass, "h-10 w-full")}
            />
          </div>
          <div>
            <label htmlFor={`date-${cert.id}`} className="mb-1 block text-xs text-muted">
              Datum
            </label>
            <input
              id={`date-${cert.id}`}
              name="date"
              type="date"
              required
              min="2000-01-01"
              max="2100-12-31"
              defaultValue={cert.cert_date}
              className={cx(fieldClass, "h-10")}
            />
          </div>
          <div>
            <label htmlFor={`body-${cert.id}`} className="sr-only">
              Tekst
            </label>
            <textarea
              id={`body-${cert.id}`}
              name="body"
              defaultValue={cert.body ?? ""}
              rows={4}
              maxLength={2000}
              placeholder="Tekst (optioneel)"
              className={cx(fieldClass, "w-full py-2")}
            />
          </div>
          {cert.image_path && !dropImage && !image ? (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/trading/certificaten/image/${cert.id}`} alt="Huidige afbeelding" className="h-16 rounded-md border border-line" />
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
            id={`img-${cert.id}`}
            onChange={setImage}
            label={cert.image_path ? "Andere afbeelding" : "Afbeelding toevoegen"}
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

  const long = (cert.body?.length ?? 0) > LONG_TEXT;

  return (
    <li
      className={cx(
        "group card rounded-2xl border border-line bg-panel p-3.5",
        pending && "opacity-70",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-[16px] font-semibold leading-snug">{cert.title}</h3>
          <p className="mt-0.5 text-xs text-faint">{formatCertDate(cert.cert_date)}</p>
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
              aria-label={`Bewerk certificaat: ${cert.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-text"
            >
              <IconPencil width={17} height={17} />
            </button>
            <button
              type="button"
              onClick={() => setMode("confirm-delete")}
              aria-label={`Verwijder certificaat: ${cert.title}`}
              className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad"
            >
              <IconTrash width={17} height={17} />
            </button>
          </div>
        )}
      </div>

      {cert.body ? (
        <div className="mt-2">
          <p
            className={cx(
              "whitespace-pre-wrap break-words text-[14px] leading-snug text-text/85",
              long && !expanded && "line-clamp-4",
            )}
          >
            {cert.body}
          </p>
          {long ? (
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

      {cert.image_path ? (
        <a
          href={`/trading/certificaten/image/${cert.id}`}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-block"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/trading/certificaten/image/${cert.id}`}
            alt={`Afbeelding bij: ${cert.title}`}
            loading="lazy"
            className="max-h-64 max-w-full rounded-lg border border-line"
          />
          <span className="sr-only">(opent in een nieuw tabblad)</span>
        </a>
      ) : null}

 {error ? <p className="mt-2 text-sm text-bad">{error}</p> : null}
    </li>
  );
}
