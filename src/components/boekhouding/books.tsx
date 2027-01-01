"use client";

import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { addReceipt, confirmReceipt, createLedgerEntry, deleteLedgerEntry, discardReceipt, updateLedgerEntry } from "@/app/(app)/boekhouding/actions";
import { LedgerFields } from "@/components/ledger/ledger-fields";
import { shrink } from "@/components/trading/shrink-image";
import { cx } from "@/components/ui";
import { formatDayMonth } from "@/lib/dates";
import { PAID_LABEL, centsToSignedInput, formatSignedEuro, countsInResult } from "@/lib/ledger/logic";
import { badgeOf, lineGroup, type Badge, type Line, type Receipt } from "@/lib/boekhouding/logic";
import type { ActionResult } from "@/lib/result";

const BADGE: Record<Badge, [string, string]> = {
  bon: ["Bon", "bg-ok/15 text-ok"],
  missing: ["Bon ontbreekt", "bg-warn/15 text-warn"],
  auto: ["Automatisch", "bg-raised text-muted"],
  own: ["Zelf", "bg-raised text-muted"],
};
const PAGE_SIZE = 40;
const primary = "press h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60";
const secondary = "press h-11 rounded-lg border border-line-strong px-4 text-sm font-medium hover:bg-raised disabled:opacity-60";

type Open = { type: "new" } | { type: "scan" } | { type: "line"; line: Line };

/** Knoppen bovenaan, de lijst met alle regels en het paneel om te boeken of te wijzigen. */
export function Books({
  lines,
  today,
  extended,
  urls,
  top,
  side,
}: {
  lines: Line[];
  today: string;
  extended: boolean;
  /** Tijdelijke adressen van de bonfoto's, per bon. */
  urls: Record<string, string>;
  /** Blokken boven de lijst (totalen, even nakijken, per maand, schulden). */
  top: ReactNode;
  side: ReactNode;
}) {
  const [open, setOpen] = useState<Open | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "out" | "in" | "missing">("all");
  const [shown, setShown] = useState(PAGE_SIZE);

  const missing = lines.filter((l) => badgeOf(l) === "missing").length;
  const filters = [
    ["all", "Alles"],
    ["out", "Uitgaven"],
    ["in", "Inkomsten"],
    ["missing", `Bon ontbreekt (${missing})`],
  ] as const;
  const q = query.trim().toLowerCase();
  const visible = lines.filter(
    (l) =>
      (filter === "all" || (filter === "out" ? l.cents < 0 : filter === "in" ? l.cents > 0 : badgeOf(l) === "missing")) &&
      (!q || `${l.title} ${lineGroup(l)}`.toLowerCase().includes(q)),
  );

  return (
    <>
      <div className="mb-6 flex flex-wrap gap-2">
        <button type="button" className={primary} onClick={() => setOpen({ type: "scan" })} disabled={!extended}>
          Bonnetje scannen
        </button>
        <button type="button" className={secondary} onClick={() => setOpen({ type: "new" })}>
          Regel toevoegen
        </button>
      </div>

      {top}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <section aria-labelledby="regels-titel" className="card min-w-0 flex-[3] overflow-hidden rounded-2xl border border-line bg-panel">
          <div className="space-y-3 p-4">
            <h2 id="regels-titel" className="text-lg font-semibold">
              Alle regels
            </h2>
            <input
              type="search"
              aria-label="Zoeken in de regels"
              placeholder="Winkel, klant of categorie"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setShown(PAGE_SIZE);
              }}
              className="h-11 w-full border border-line-strong bg-ink px-3.5 text-[16px]"
            />
            <div className="flex flex-wrap gap-2">
              {filters.map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => {
                    setFilter(key);
                    setShown(PAGE_SIZE);
                  }}
                  className={cx("press h-10 rounded-full border px-3.5 text-sm", filter === key ? "border-accent bg-accent/20" : "border-line-strong")}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          {visible.length === 0 ? (
            <p className="border-t border-line px-4 py-8 text-muted">Geen regels gevonden.</p>
          ) : (
            <ul className="divide-y divide-line border-t border-line">
              {visible.slice(0, shown).map((l) => {
                const [label, style] = BADGE[badgeOf(l)];
                return (
                  <li key={l.key}>
                    <button type="button" onClick={() => setOpen({ type: "line", line: l })} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-raised">
                      <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="min-w-0 flex-[1_1_11rem]">
                          <span className="block break-words font-medium">{l.title}</span>
                          <span className="block text-[13px] text-muted">
                            {formatDayMonth(l.date)} · {lineGroup(l)}
                            {l.paid ? ` · ${PAID_LABEL[l.paid]}` : ""}
                          </span>
                        </span>
                        <span className={cx("pill", style)}>{label}</span>
                      </span>
                      <span className={cx("shrink-0 text-right font-semibold tabular-nums", l.cents > 0 && countsInResult(l.category) && "text-ok")}>
                        {formatSignedEuro(l.cents)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {visible.length > shown ? (
            <div className="border-t border-line p-3">
              <button type="button" className={cx(secondary, "w-full")} onClick={() => setShown(shown + PAGE_SIZE)}>
                Meer tonen ({visible.length - shown})
              </button>
            </div>
          ) : null}
        </section>
        <div className="flex min-w-0 flex-[2] flex-col gap-4">{side}</div>
      </div>

      {open ? <Panel key={open.type === "line" ? open.line.key : open.type} open={open} today={today} extended={extended} urls={urls} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

function Panel({ open, today, extended, urls, onClose }: { open: Open; today: string; extended: boolean; urls: Record<string, string>; onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);

  const line = open.type === "line" ? open.line : null;
  const entry = line?.entry ?? null;
  const receipt = line?.receipt ?? null;
  const url = receipt ? urls[receipt.id] : undefined;
  const title = open.type === "scan" ? "Bonnetje scannen" : open.type === "new" ? "Regel toevoegen" : line!.title;

  function run(action: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) onClose();
      else setError(result.error);
    });
  }

  async function withFile(formData: FormData, file: File) {
    try {
      formData.set("file", file.type === "application/pdf" ? file : await shrink(file));
    } catch {
      formData.set("file", file);
    }
  }

  /** Nieuwe regel; bij "scannen" eerst de regel, dan de foto erbij. */
  function save(formData: FormData) {
    const file = formData.get("file");
    // Zonder de foto: die gaat apart, pas na het verkleinen.
    const fields = new FormData();
    for (const [key, value] of formData) if (key !== "file") fields.append(key, value);
    run(async () => {
      if (entry) {
        fields.set("id", entry.id);
        return updateLedgerEntry(fields);
      }
      const made = await createLedgerEntry(fields);
      if (!made.ok || !made.id || !(file instanceof File) || file.size === 0) return made;
      const upload = new FormData();
      upload.set("id", made.id);
      await withFile(upload, file);
      const added = await addReceipt(upload);
      return added.ok ? added : { ok: false, error: `De regel staat erin, maar de foto niet: ${added.error}` };
    });
  }

  function attach(file: File | undefined) {
    if (!file || !entry) return;
    run(async () => {
      const upload = new FormData();
      upload.set("id", entry.id);
      await withFile(upload, file);
      return addReceipt(upload);
    });
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-label={title}
      className="m-0 ml-auto h-dvh max-h-dvh w-full max-w-md overflow-y-auto border-l border-line-strong bg-shell p-5 text-text backdrop:bg-black/60"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="min-w-0 break-words text-xl font-semibold">{title}</h2>
        <button type="button" className={secondary} onClick={onClose}>
          Sluiten
        </button>
      </div>

      {receipt ? <ReceiptView receipt={receipt} url={url} /> : null}
      {entry && !receipt && line!.cents < 0 && extended ? (
        <label className="mb-4 block rounded-2xl border-2 border-dashed border-accent/50 p-4">
          <span className="mb-2 block font-medium">Bon toevoegen aan deze regel</span>
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={(e) => attach(e.target.files?.[0])} className="w-full text-sm" />
        </label>
      ) : null}
      {line && !entry ? <p className="mb-4 text-sm text-muted">Gevonden bij {line.paid ? PAID_LABEL[line.paid] : "je bank"}, nog niet geboekt. Vul aan en sla op.</p> : null}

      <form action={save} className="space-y-3">
        {open.type === "scan" ? (
          <label className="block rounded-2xl border-2 border-dashed border-accent/50 p-4">
            <span className="mb-1 block font-medium">Foto of pdf van de bon</span>
            <span className="mb-2 block text-sm text-muted">Vul hieronder winkel en bedrag in. Stuur je de foto naar Eunice in Telegram, dan leest zij die voor jou.</span>
            <input type="file" name="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className="w-full text-sm" />
          </label>
        ) : null}
        <LedgerFields
          idPrefix="panel"
          date={line?.date ?? today}
          amount={line ? centsToSignedInput(line.cents) : open.type === "scan" ? "-" : ""}
          category={entry?.category ?? "other"}
          source={entry?.source ?? "other"}
          description={line?.title.slice(0, 120) ?? ""}
          projectId={entry?.project_id ?? null}
          extended={extended}
          client={entry?.client ?? null}
          paidWith={entry ? (entry.paid_with ?? null) : (line?.paid ?? null)}
          bankRef={entry ? null : (line?.bankRef ?? null)}
        />
        {error ? (
          <p role="alert" className="text-sm text-bad-text">
            {error}
          </p>
        ) : null}
        <button type="submit" disabled={pending} className={cx(primary, "w-full")}>
          {pending ? "Bezig…" : entry ? "Opslaan" : "Boeken"}
        </button>
      </form>

      {entry ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {confirming ? (
            <>
              <span className="text-sm text-muted">Deze regel verwijderen?</span>
              <button type="button" disabled={pending} className={cx(secondary, "text-bad")} onClick={() => run(() => deleteLedgerEntry(entry.id))}>
                Ja, verwijderen
              </button>
              <button type="button" className={secondary} onClick={() => setConfirming(false)}>
                Nee
              </button>
            </>
          ) : (
            <button type="button" className={cx(secondary, "text-bad")} onClick={() => setConfirming(true)}>
              Verwijderen
            </button>
          )}
        </div>
      ) : null}
    </dialog>
  );
}

function ReceiptView({ receipt, url }: { receipt: Receipt; url?: string }) {
  if (!url) return <p className="mb-4 text-sm text-muted">Bon bewaard zonder foto.</p>;
  return (
    <a href={url} target="_blank" rel="noreferrer" className="mb-4 block overflow-hidden rounded-2xl border border-line bg-raised">
      {receipt.image_path?.endsWith(".pdf") ? (
        <span className="block p-4 underline">Bon openen (pdf)</span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- tijdelijke, ondertekende link uit de privé-opslag
        <img src={url} alt={`Bon van ${receipt.merchant}`} className="mx-auto max-h-80 w-auto" />
      )}
    </a>
  );
}

/** "Even nakijken": bonnen waar Eunice over twijfelde. */
export function CheckList({ receipts, urls }: { receipts: Receipt[]; urls: Record<string, string> }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const run = (action: () => Promise<ActionResult>) => {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error);
    });
  };
  if (receipts.length === 0) return null;
  return (
    <section aria-labelledby="nakijken-titel" className="mb-6 rounded-2xl border border-warn/40 bg-warn/5 p-4">
      <h2 id="nakijken-titel" className="text-lg font-semibold">
        Even nakijken
      </h2>
      <p className="mb-3 text-sm text-muted">Deze bonnen zijn nog niet geboekt.</p>
      {error ? (
        <p role="alert" className="mb-2 text-sm text-bad-text">
          {error}
        </p>
      ) : null}
      <ul className="grid gap-3 sm:grid-cols-2">
        {receipts.map((r) => (
          <li key={r.id} className="flex flex-col gap-2 rounded-xl bg-panel p-3">
            <div className="flex justify-between gap-3">
              <span className="min-w-0">
                <span className="block break-words font-medium">{r.merchant}</span>
                <span className="text-[13px] text-muted">{formatDayMonth(r.receipt_date)}</span>
              </span>
              <span className="font-semibold tabular-nums">{formatSignedEuro(-r.total_cents)}</span>
            </div>
            <p className="text-sm text-warn">{r.check_reason}</p>
            <div className="mt-auto flex flex-wrap gap-2">
              {(["wise", "ing", "cash"] as const).map((bank) => (
                <button key={bank} type="button" disabled={pending} className={secondary} onClick={() => run(() => confirmReceipt(r.id, bank))}>
                  Boek ({PAID_LABEL[bank]})
                </button>
              ))}
              <button type="button" disabled={pending} className={cx(secondary, "text-bad")} onClick={() => run(() => discardReceipt(r.id))}>
                Weggooien
              </button>
              {urls[r.id] ? (
                <a href={urls[r.id]} target="_blank" rel="noreferrer" className="self-center text-sm underline">
                  Bon bekijken
                </a>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
