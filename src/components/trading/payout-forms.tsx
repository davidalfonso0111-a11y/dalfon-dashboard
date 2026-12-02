"use client";

import { useState, useTransition } from "react";
import { addTradingPayout, deleteTradingPayout } from "@/app/(app)/trading/payouts/actions";
import { IconTrash } from "@/components/icons";
import { fieldClass } from "@/components/projects/forms";
import { formatDayMonth } from "@/lib/dates";
import { formatEuro } from "@/lib/finance/logic";
import { firmOf, formatDollar, type Payout } from "@/lib/trading/payouts";

const primary =
  "h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60";

const FIRMS = ["Topstep", "Tradeify", "FTMO", "Apex", "Lucid", "MyFundedFutures", "Take Profit Trader"];

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <label htmlFor={id} className="mb-1 block text-xs text-muted">
        {label}
        {hint ? <span className="text-faint"> · {hint}</span> : null}
      </label>
      {children}
    </div>
  );
}

/** Nieuwe propfirm-payout in dollar. Komt meteen in de Boekhouding als inkomst (in euro). */
export function TradingPayoutForm({ today, rate }: { today: string; rate: number | null }) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [key, setKey] = useState(0);
  const [usd, setUsd] = useState("");
  const [pending, startTransition] = useTransition();

  const raw = usd.trim().replace(/\$/g, "");
  const usdNumber = Number(/,\d{1,2}$/.test(raw) ? raw.replace(/\./g, "").replace(",", ".") : raw.replace(",", "."));
  const preview = rate && Number.isFinite(usdNumber) && usdNumber > 0 ? formatEuro(Math.round(usdNumber * 100 * rate)) : null;

  return (
    <form
      key={key}
      action={(fd) => {
        setError(null);
        setSaved(false);
        startTransition(async () => {
          const r = await addTradingPayout(fd);
          if (r.ok) {
            setKey((k) => k + 1);
            setUsd("");
            setSaved(true);
          } else setError(r.error);
        });
      }}
      className="space-y-3"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[150px_1fr_140px_160px]">
        <Field id="po-date" label="Datum">
          <input id="po-date" name="date" type="date" required defaultValue={today} className={fieldClass} />
        </Field>
        <Field id="po-firm" label="Propfirm">
          <input id="po-firm" name="firm" required maxLength={60} placeholder="bv. Topstep" list="po-firms" className={fieldClass} />
          <datalist id="po-firms">
            {FIRMS.map((f) => (
              <option key={f} value={f} />
            ))}
          </datalist>
        </Field>
        <Field id="po-usd" label="Bedrag ($)">
          <input
            id="po-usd"
            name="amountUsd"
            inputMode="decimal"
            required
            autoComplete="off"
            placeholder="bv. 1250"
            value={usd}
            onChange={(e) => setUsd(e.target.value)}
            className={fieldClass}
          />
        </Field>
        <Field id="po-eur" label="Ontvangen (€)" hint="optioneel">
          <input
            id="po-eur"
            name="amountEur"
            inputMode="decimal"
            autoComplete="off"
            placeholder={preview ? `≈ ${preview}` : "bv. 1150,40"}
            className={fieldClass}
          />
        </Field>
      </div>
      <Field id="po-note" label="Notitie" hint="optioneel">
        <input id="po-note" name="note" maxLength={50} placeholder="bv. 100k account, 2e payout" className={fieldClass} />
      </Field>
      <p className="text-xs text-faint">
        Laat je het euro-veld leeg, dan rekent het dashboard om met de koers van vandaag
        {rate ? ` (1 $ = ${rate.toFixed(4).replace(".", ",")} €)` : ""}. Vul het in als je weet wat er echt op je rekening kwam.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Bezig…" : "Payout toevoegen"}
        </button>
        {saved ? (
          <span role="status" className="text-sm text-ok">
            Toegevoegd, ook in Boekhouding en Overzicht.
          </span>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </form>
  );
}

export function PayoutRow({ payout }: { payout: Payout }) {
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const parts = payout.description.split(" · ");
  const note = parts.length > 1 ? parts.slice(1).join(" · ") : null;

  return (
    <li className="border-b border-line py-3 last:border-0">
      <div className="flex items-center gap-3">
        <span className="w-14 shrink-0 text-sm tabular-nums text-muted">{formatDayMonth(payout.entry_date)}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{firmOf(payout.description)}</span>
          {note ? <span className="block truncate text-xs text-faint">{note}</span> : null}
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-display font-bold tabular-nums text-ok">
            {payout.amount_usd_cents ? formatDollar(payout.amount_usd_cents) : "—"}
          </span>
          <span className="block text-xs tabular-nums text-muted">{formatEuro(payout.amount_cents)}</span>
        </span>
        {confirm ? (
          <span className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const r = await deleteTradingPayout(payout.id);
                  if (!r.ok) setError(r.error);
                })
              }
              className="h-8 rounded-md border border-bad/50 px-2.5 text-[13px] text-bad hover:bg-bad/10"
            >
              Verwijderen
            </button>
            <button type="button" onClick={() => setConfirm(false)} className="h-8 rounded-md px-2 text-[13px] text-muted hover:text-text">
              Nee
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={() => setConfirm(true)}
            aria-label={`Verwijder payout ${payout.description}`}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-bad"
          >
            <IconTrash width={16} height={16} />
          </button>
        )}
      </div>
      {error ? (
        <p role="alert" className="mt-1 text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </li>
  );
}
