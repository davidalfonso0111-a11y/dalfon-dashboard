"use client";

import { useState, useTransition } from "react";
import { addTradeImage, removeTradeImage, updateAutoTradeNote } from "@/app/(app)/trading/actions";
import { cx } from "@/components/ui";
import { formatTime } from "@/lib/dates";
import { autoFlags, formatContracts, formatDuration, formatPrice } from "@/lib/trading/auto";
import { remainingSlots } from "@/lib/trading/image";
import { OUTCOME_LABEL, formatUsd, outcomeOf, pnlTone, type Trade } from "@/lib/trading/logic";
import { ImagesPicker } from "./images-picker";
import { fieldClass } from "./trade-form";
import { toneClass } from "./trade-row";

/**
 * Een automatisch gelogde trade (uit NinjaTrader). Het resultaat staat vast: geen bewerken van het
 * bedrag, geen BE-wissel, geen verwijderen. Een notitie en afbeeldingen toevoegen kan wel.
 */
export function AutoTradeRow({ trade }: { trade: Trade }) {
  const [editing, setEditing] = useState(false);
  const [newImages, setNewImages] = useState<File[]>([]);
  const [pickerKey, setPickerKey] = useState(0);
  const [removed, setRemoved] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const auto = trade.auto;
  const tone = pnlTone(trade.pnl_cents);
  const outcome = outcomeOf(trade.pnl_cents, trade.breakeven);
  const flags = auto ? autoFlags(auto) : [];

  const details: string[] = [];
  if (auto) {
    if (auto.instrument) details.push(auto.instrument);
    if (auto.direction) details.push(auto.direction === "long" ? "Long" : "Short");
    const contracts = formatContracts(auto.contracts);
    if (contracts) details.push(contracts);
  }
  const prices =
    auto && auto.entry_price !== null && auto.exit_price !== null
      ? `${formatPrice(auto.entry_price)} → ${formatPrice(auto.exit_price)}`
      : "";
  const times =
    auto?.entry_time && auto.exit_time
      ? `${formatTime(auto.entry_time)} → ${formatTime(auto.exit_time)}`
      : "";
  const duration = auto ? formatDuration(auto.duration_seconds) : "";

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
      const result = await updateAutoTradeNote(fd);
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
      setEditing(false);
      reset();
    });
  }

  if (editing) {
    return (
      <li className="rounded-xl border border-line-strong bg-raised p-3">
        <p className={cx("mb-3 text-[17px] font-semibold tabular-nums", toneClass[tone])}>
          {formatUsd(trade.pnl_cents)}
          <span className="ml-2 text-xs font-normal text-faint">Automatisch gelogd, het resultaat staat vast.</span>
        </p>
        <form
          onSubmit={save}
          onKeyDown={(e) => {
            if (e.key === "Escape") setEditing(false);
          }}
          className="space-y-3"
        >
          <div>
            <label htmlFor={`note-${trade.id}`} className="sr-only">
              Notitie
            </label>
            <textarea
              id={`note-${trade.id}`}
              name="note"
              defaultValue={trade.note ?? ""}
              rows={3}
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
                setEditing(false);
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

  return (
    <li className={cx("group flex items-start gap-3 rounded-xl px-2 py-3 hover:bg-panel", pending && "opacity-70")}>
      <div className="min-w-0 flex-1">
        <p className={cx("text-[17px] font-semibold tabular-nums", toneClass[tone])}>
          {formatUsd(trade.pnl_cents)}
          <span className="ml-2 inline-flex h-6 min-w-9 items-center justify-center rounded-md border border-line bg-raised px-1.5 align-middle text-[11px] font-semibold text-muted">
            {OUTCOME_LABEL[outcome]}
          </span>
          <span className="ml-2 inline-flex h-6 items-center rounded-md border border-line px-1.5 align-middle text-[11px] font-medium text-faint">
            Automatisch
          </span>
        </p>
        {details.length > 0 ? <p className="mt-1 text-[14px] text-text/85">{details.join(" · ")}</p> : null}
        {prices || times || duration ? (
          <p className="mt-0.5 text-[13px] tabular-nums text-muted">
            {[prices, times, duration].filter(Boolean).join(" · ")}
          </p>
        ) : null}
        {flags.length > 0 ? (
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {flags.map((flag) => (
              <li key={flag} className="rounded-md border border-bad/40 px-1.5 py-0.5 text-[12px] font-medium text-bad">
                {flag}
              </li>
            ))}
          </ul>
        ) : null}
        {trade.note ? (
          <p className="mt-1.5 whitespace-pre-wrap break-words text-[14px] leading-snug text-text/85">
            {trade.note}
          </p>
        ) : null}
        {trade.images.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-2">
            {trade.images.map((img, index) => (
              <li key={img.id}>
                <a href={`/trading/image/${img.id}`} target="_blank" rel="noopener noreferrer" className="inline-block">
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
      <button
        type="button"
        onClick={() => setEditing(true)}
        className="h-8 shrink-0 rounded-md border border-line px-2.5 text-[13px] text-muted hover:border-line-strong hover:text-text"
      >
        Foto&apos;s en notitie
      </button>
    </li>
  );
}
