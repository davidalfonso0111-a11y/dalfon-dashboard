"use client";

import { useState, useTransition } from "react";
import { deleteAanvraag, setAanvraagNote, setAanvraagStatus } from "@/app/(app)/aanvragen/actions";
import { IconTrash } from "@/components/icons";
import { cx } from "@/components/ui";
import { fieldClass } from "@/components/trading/trade-form";
import { formatDateTime } from "@/lib/dates";
import {
  BUDGET_LABEL,
  KIND_LABEL,
  SOURCE_LABEL,
  STATUSES,
  STATUS_LABEL,
  TIMING_LABEL,
  detailLines,
  type Lead,
} from "@/lib/aanvragen/logic";

const STATUS_TONE: Record<Lead["status"], string> = {
  new: "border-accent/40 bg-accent/12 text-accent-soft",
  contacted: "border-info/40 bg-info/10 text-info",
  quoted: "border-warn/40 bg-warn/10 text-warn",
  won: "border-ok/40 bg-ok/10 text-ok",
  lost: "border-line-strong bg-raised text-muted",
};

export function AanvraagCard({ item }: { item: Lead }) {
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState(item.note ?? "");
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<{ ok: true } | { ok: false; error: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error);
    });
  }

  const subject = encodeURIComponent(`Je aanvraag bij DALFON: ${KIND_LABEL[item.kind]}`);

  return (
    <li className="card rounded-2xl border border-line bg-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted">
            {KIND_LABEL[item.kind] ?? item.kind} · {SOURCE_LABEL[item.source] ?? item.source}
          </p>
          <h3 className="mt-1 font-display text-[18px] font-bold leading-tight">
            {item.name}
            {item.company ? <span className="font-normal text-muted"> · {item.company}</span> : null}
          </h3>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm">
            <a href={`mailto:${item.email}?subject=${subject}`} className="text-accent-soft hover:underline">
              {item.email}
            </a>
            {item.phone ? (
              <a href={`tel:${item.phone.replace(/\s+/g, "")}`} className="text-muted hover:text-text">
                {item.phone}
              </a>
            ) : null}
          </p>
        </div>
        <span className={cx("rounded-full border px-2.5 py-1 text-xs font-semibold", STATUS_TONE[item.status])}>
          {STATUS_LABEL[item.status]}
        </span>
      </div>

      {item.message ? (
        <p className="mt-3 whitespace-pre-line text-[14.5px] leading-relaxed text-text">{item.message}</p>
      ) : null}
      {detailLines(item.details).length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {detailLines(item.details).map((d) => (
            <li key={d.key} className="rounded-full border border-line bg-raised px-2.5 py-1 text-xs text-muted">
              {d.value}
            </li>
          ))}
        </ul>
      ) : null}

      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        <div>
          <dt className="inline">Budget: </dt>
          <dd className="inline text-text">{BUDGET_LABEL[item.budget] ?? item.budget}</dd>
        </div>
        <div>
          <dt className="inline">Timing: </dt>
          <dd className="inline text-text">{TIMING_LABEL[item.timing] ?? item.timing}</dd>
        </div>
        <div>
          <dt className="inline">Binnen: </dt>
          <dd className="inline text-text">{formatDateTime(item.created_at)}</dd>
        </div>
      </dl>

      <div className="mt-4 flex flex-wrap items-end gap-2 border-t border-line pt-3">
        <label className="text-xs text-muted">
          <span className="mb-1 block">Status</span>
          <select
            value={item.status}
            disabled={pending}
            onChange={(e) => {
              const status = e.target.value;
              run(() => setAanvraagStatus(item.id, status));
            }}
            className={cx(fieldClass, "h-10")}
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </label>
        <label className="min-w-48 flex-1 text-xs text-muted">
          <span className="mb-1 block">Eigen notitie (alleen voor jou)</span>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => {
              if (note !== (item.note ?? "")) run(() => setAanvraagNote(item.id, note));
            }}
            maxLength={4000}
            placeholder="bv. gebeld op maandag, offerte € 1.500"
            className={cx(fieldClass, "h-10 w-full")}
          />
        </label>
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            if (window.confirm(`Aanvraag van ${item.name} verwijderen?`)) run(() => deleteAanvraag(item.id));
          }}
          aria-label={`Aanvraag van ${item.name} verwijderen`}
          className="press flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-bad/10 hover:text-bad"
        >
          <IconTrash width={17} height={17} />
        </button>
      </div>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </li>
  );
}
