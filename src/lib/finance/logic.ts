/** Financiën: pure rekenregels, los van de database en het netwerk (testbaar). */
import { SOURCES, type LedgerEntry, type Source } from "@/lib/ledger/logic";

export const SATS_PER_BTC = 100_000_000;
const MAX_SATS = 2_100_000_000_000_000; // 21 miljoen BTC

export const HOLDING_KINDS = ["bank", "savings", "btc", "other"] as const;
export type HoldingKind = (typeof HOLDING_KINDS)[number];

export const HOLDING_KIND_LABEL: Record<HoldingKind, string> = {
  bank: "Rekening",
  savings: "Spaarrekening",
  btc: "Bitcoin",
  other: "Ander bezit",
};

export type Holding = {
  id: string;
  kind: HoldingKind;
  name: string;
  /** Bank en overig: eurocent. BTC: null. */
  amount_cents: number | null;
  /** BTC: satoshi. Anders: null. */
  amount_sats: number | null;
  updated_at: string;
};

/** "0,0523", "0.5", "1" → satoshi. Hooguit 8 decimalen, niet negatief. */
export function parseBtcAmount(input: string): number | "invalid" {
  const value = input.trim().replace(/\s/g, "").replace(/btc$/i, "");
  const match = /^(\d{1,8})(?:[.,](\d{1,8}))?$/.exec(value);
  if (!match) return "invalid";
  const sats = Number(match[1]) * SATS_PER_BTC + Number((match[2] ?? "0").padEnd(8, "0"));
  if (!Number.isSafeInteger(sats) || sats > MAX_SATS) return "invalid";
  return sats;
}

/** 5230000 → "0,0523 BTC" (zonder overbodige nullen). */
export function formatBtc(sats: number): string {
  const btc = sats / SATS_PER_BTC;
  return `${new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 8 }).format(btc)} BTC`;
}

/** Satoshi → invoertekst: 5230000 → "0,0523". */
export function satsToInput(sats: number): string {
  return (sats / SATS_PER_BTC).toFixed(8).replace(/\.?0+$/, "").replace(".", ",");
}

/** Eurocent → invoertekst zonder teken-plus: -1250 → "-12,50". */
export function centsToInput(cents: number): string {
  return `${cents < 0 ? "-" : ""}${(Math.abs(cents) / 100).toFixed(2).replace(".", ",")}`;
}

/** Waarde in eurocent. BTC zonder koers = null (onbekend, nooit stil op nul). */
export function holdingValueCents(h: Holding, btcPriceEur: number | null): number | null {
  if (h.kind === "btc") {
    if (btcPriceEur === null || h.amount_sats === null) return null;
    return Math.round((h.amount_sats / SATS_PER_BTC) * btcPriceEur * 100);
  }
  return h.amount_cents ?? 0;
}

export type NetWorth = {
  /** Rekeningen + overig (zonder spaarrekeningen), in eurocent. */
  cashCents: number;
  /** Spaarrekeningen, in eurocent. */
  savingsCents: number;
  /** Netto van alle boekhoudregels (inkomsten min uitgaven), in eurocent. */
  ledgerCents: number;
  /** Telt de boekhouding mee in het totaal? Niet als Wise live gekoppeld is (zit al in het saldo). */
  ledgerCounted: boolean;
  /** Live Wise-saldo (rekeningen + potjes) in eurocent; null als Wise niet gekoppeld is. */
  wiseCents: number | null;
  /** Totaal satoshi over alle BTC-regels. */
  btcSats: number;
  /** Waarde van de BTC in eurocent; null als de koers ontbreekt. */
  btcCents: number | null;
  /** Alles samen; null als er BTC is maar geen koers. */
  totalCents: number | null;
};

/** Live Wise-totalen (zie lib/wise): gewone rekeningen en potjes, in eurocent. */
export type WiseLive = { cashCents: number; savingsCents: number };

/**
 * Totaal vermogen = rekeningen + spaarrekeningen + bitcoin + netto boekhouding.
 * Elke inkomst (+) en uitgave (−) die je in de Boekhouding zet, telt zo meteen mee.
 *
 * Is Wise live gekoppeld, dan telt het Wise-saldo mee (rekeningen bij "op rekeningen", potjes bij
 * "sparen") en telt de boekhouding NIET meer extra mee: wat op Wise binnenkwam of eraf ging,
 * zit al in dat saldo. Zo wordt niets dubbel geteld.
 */
export function netWorth(
  holdings: Holding[],
  btcPriceEur: number | null,
  ledgerCents = 0,
  wise: WiseLive | null = null,
): NetWorth {
  let cashCents = 0;
  let savingsCents = 0;
  let btcSats = 0;
  for (const h of holdings) {
    if (h.kind === "btc") btcSats += h.amount_sats ?? 0;
    else if (h.kind === "savings") savingsCents += h.amount_cents ?? 0;
    else cashCents += h.amount_cents ?? 0;
  }
  if (wise) {
    cashCents += wise.cashCents;
    savingsCents += wise.savingsCents;
  }
  const ledgerCounted = wise === null;
  const btcCents =
    btcSats === 0 ? 0 : btcPriceEur === null ? null : Math.round((btcSats / SATS_PER_BTC) * btcPriceEur * 100);
  return {
    cashCents,
    savingsCents,
    ledgerCents,
    ledgerCounted,
    wiseCents: wise ? wise.cashCents + wise.savingsCents : null,
    btcSats,
    btcCents,
    totalCents: btcCents === null ? null : cashCents + savingsCents + btcCents + (ledgerCounted ? ledgerCents : 0),
  };
}

export type SourceTotals = { source: Source; income: number; expenses: number; net: number };

/** Per bron: inkomsten, uitgaven en netto, in vaste volgorde. Alleen regels binnen [from, to] (maanden "YYYY-MM"). */
export function totalsBySource(entries: LedgerEntry[], from?: string, to?: string): SourceTotals[] {
  const inRange = entries.filter((e) => {
    const m = e.entry_month.slice(0, 7);
    return (!from || m >= from) && (!to || m <= to);
  });
  return SOURCES.map((source) => {
    let income = 0;
    let expenses = 0;
    for (const e of inRange) {
      if (e.source !== source) continue;
      if (e.amount_cents > 0) income += e.amount_cents;
      else expenses += e.amount_cents;
    }
    return { source, income, expenses, net: income + expenses };
  });
}

export type MonthBySource = { month: string; net: Record<Source, number>; total: number };

/** De laatste `count` maanden tot en met `lastMonth` ("YYYY-MM"), oudste eerst, ook lege maanden. */
export function monthsBySource(entries: LedgerEntry[], lastMonth: string, count = 12): MonthBySource[] {
  const months: string[] = [];
  let y = Number(lastMonth.slice(0, 4));
  let m = Number(lastMonth.slice(5, 7));
  for (let i = 0; i < count; i++) {
    months.unshift(`${y}-${String(m).padStart(2, "0")}`);
    m -= 1;
    if (m === 0) {
      m = 12;
      y -= 1;
    }
  }
  return months.map((month) => {
    const net = Object.fromEntries(SOURCES.map((s) => [s, 0])) as Record<Source, number>;
    for (const e of entries) if (e.entry_month.slice(0, 7) === month) net[e.source] += e.amount_cents;
    return { month, net, total: SOURCES.reduce((sum, s) => sum + net[s], 0) };
  });
}

/** "€ 1.234,56" zonder teken-plus (voor saldo's). */
export function formatEuro(cents: number): string {
  return new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" }).format(cents / 100);
}
