"use client";

import { useState, useTransition } from "react";
import {
  addTradeImage,
  deleteTrade,
  removeTradeImage,
  setTradeOutcome,
  updateTrade,
} from "@/app/(app)/trading/actions";
import { IconPencil, IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import {
  OUTCOME_LABEL,
  centsToInput,
  formatUsd,
  outcomeOf,
  pnlTone,
  type PnlTone,
  type Trade,
} from "@/lib/trading/logic";
import { remainingSlots } from "@/lib/trading/image";
import { ImagesPicker } from "./images-picker";
import { OutcomeChoice } from "./outcome-choice";
import { SignToggle } from "./sign-toggle";
import { fieldClass } from "./trade-form";

export const toneClass: Record<PnlTone, string> = {
  win: "text-ok",
  loss: "text-bad",
  flat: "text-muted",
};

export function TradeRow({ trade }: { trade: Trade }) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm-delete">("view");
  const [newImages, setNewImages] = useState<File[]>([]);
  const [pickerKey, setPickerKey] = useState(0);
  const [removed, setRemoved] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pnl, setPnl] = useState(() => centsToInput(trade.pnl_cents));
  const [pending, startTransition] = useTransition();

  function toggleOutcome() {
    const next = outcomeOf(trade.pnl_cents, trade.breakeven) === "be" ? "normal" : "be";
    const fd = new FormData();
    fd.set("id", trade.id);
    fd.set("outcome", next);
    setError(null);
    startTransition(async () => {
      const result = await setTradeOutcome(fd);
      if (!result.ok) setError(result.error);
    });
  }

  function reset() {
    setNewImages([]);
    setRemoved([]);
    setPickerKey((k) => k + 1);
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fd = new FormData(event.currentTarget);
    fd.set("id", trade.id);
    const toAdd = newImages;
    const toRemove = removed;
    setError(null);
    startTransition(async () => {
      const result = await updateTrade(fd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      let failed = 0;
      for (const imageId of toRemove) {
        const gone = await removeTradeImage(imageId);
        if (!gone.ok) failed++;
      }
      for (const file of toAdd) {
        const upload = new FormData();
        upload.set("tradeId", trade.id);
        upload.set("image", file);
        const added = await addTradeImage(upload);
        if (!added.ok) failed++;
      }
      if (failed > 0) {
        setError(`${failed} afbeelding(en) konden niet worden aangepast. Probeer het opnieuw.`);
        reset();
        return;
      }
      setMode("view");
      reset();
    });
  }

  function remove() {
    setError(null);
    startTransition(async () => {
      const result = await deleteTrade(trade.id);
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
            <label htmlFor={`pnl-${trade.id}`} className="sr-only">
              Resultaat in USD
            </label>
            <div className="flex gap-2">
            <input
              id={`pnl-${trade.id}`}
              name="pnl"
              value={pnl}
              onChange={(e) => setPnl(e.target.value)}
              inputMode="decimal"
              autoComplete="off"
              required
              autoFocus
              maxLength={14}
              className={cx(fieldClass, "h-10 min-w-0 flex-1")}
            />
            <SignToggle value={pnl} onChange={setPnl} inputId={`pnl-${trade.id}`} />
            </div>
          </div>
          <OutcomeChoice pnl={pnl} idPrefix={`outcome-${trade.id}`} defaultBreakeven={trade.breakeven} />
          <div>
            <label htmlFor={`note-${trade.id}`} className="sr-only">
              Notitie
            </label>
            <textarea
              id={`note-${trade.id}`}
              name="note"
              defaultValue={trade.note ?? ""}
              rows={2}
              maxLength={5000}
              placeholder="Notitie (optioneel)"
              className={cx(fieldClass, "w-full py-2")}
            />
          </div>
          {trade.images.length > 0 ? (
            <ul className="flex flex-wrap gap-2">
              {trade.images.map((img, index) => {
                const gone = removed.includes(img.id);
                return (
                  <li key={img.id} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/trading/image/${img.id}`}
                      alt={`Afbeelding ${index + 1}`}
                      className={cx("h-20 rounded-md border border-line", gone && "opacity-30")}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setRemoved((r) => (gone ? r.filter((x) => x !== img.id) : [...r, img.id]))
                      }
                      className="mt-1 block text-[12px] text-muted underline hover:text-text"
                    >
                      {gone ? "Toch houden" : "Verwijderen"}
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : null}
          <ImagesPicker
            key={pickerKey}
            id={`imgs-${trade.id}`}
            max={remainingSlots(trade.images.length - removed.length)}
            onChange={setNewImages}
          />
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={pending}
              className="h-10 rounded-lg bg-accent px-3.5 text-sm font-semibold text-accent-ink disabled:opacity-60"
            >
              {pending ? "Bezig…" : "Opslaan"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("view");
                setPnl(centsToInput(trade.pnl_cents));
                reset();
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

  const tone = pnlTone(trade.pnl_cents);
  const outcome = outcomeOf(trade.pnl_cents, trade.breakeven);
  // Winst wisselt tussen TP en BE, verlies tussen SL en BE. Exact 0 is altijd BE.
  const canToggle = trade.pnl_cents !== 0;
  const normalLabel = trade.pnl_cents > 0 ? "TP" : "SL";

  return (
    <li className={cx("group flex items-start gap-3 rounded-xl px-2 py-3 hover:bg-panel", pending && "opacity-70")}>
      <div className="min-w-0 flex-1">
        <p className={cx("text-[17px] font-semibold tabular-nums", toneClass[tone])}>
          {formatUsd(trade.pnl_cents)}
          {canToggle ? (
            <button
              type="button"
              onClick={toggleOutcome}
              disabled={pending}
              title={outcome === "be" ? `Breakeven: klik om ${normalLabel} van te maken` : `${normalLabel}: klik om BE van te maken`}
              aria-label={`${OUTCOME_LABEL[outcome]}, klik om te wisselen tussen ${normalLabel} en BE`}
              className="ml-2 inline-flex h-6 min-w-9 items-center justify-center rounded-md border border-line bg-raised px-1.5 align-middle text-[11px] font-semibold text-muted hover:border-line-strong hover:text-text"
            >
              {OUTCOME_LABEL[outcome]}
            </button>
          ) : (
            <span className="ml-2 inline-flex h-6 min-w-9 items-center justify-center rounded-md border border-line bg-raised px-1.5 align-middle text-[11px] font-semibold text-muted">
              {OUTCOME_LABEL[outcome]}
            </span>
          )}
        </p>
        {trade.note ? (
          <p className="mt-1 whitespace-pre-wrap break-words text-[14px] leading-snug text-text/85">
            {trade.note}
          </p>
        ) : null}
        {trade.images.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {trade.images.map((img, index) => (
              <li key={img.id}>
                <a
                  href={`/trading/image/${img.id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/trading/image/${img.id}`}
                    alt={`Afbeelding ${index + 1} bij deze trade`}
                    loading="lazy"
                    className="max-h-32 max-w-full rounded-lg border border-line"
                  />
                  <span className="sr-only">(opent in een nieuw tabblad)</span>
                </a>
              </li>
            ))}
          </ul>
        ) : null}
        {error ? <p className="mt-1 text-sm text-bad">{error}</p> : null}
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
        <div className="flex shrink-0 items-center gap-0.5 transition-opacity md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100">
          <button
            type="button"
            onClick={() => setMode("edit")}
            aria-label="Bewerk deze trade"
            className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-text"
          >
            <IconPencil width={17} height={17} />
          </button>
          <button
            type="button"
            onClick={() => setMode("confirm-delete")}
            aria-label="Verwijder deze trade"
            className="flex h-8 w-8 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad"
          >
            <IconTrash width={17} height={17} />
          </button>
        </div>
      )}
    </li>
  );
}
