import { z } from "zod";

/**
 * Pure regels voor de Wise-koppeling (alleen lezen), los van netwerk en framework.
 * Alles wat van Wise komt, wordt hier streng nagekeken voor we het tonen of meetellen.
 */

const CURRENCY_RE = /^[A-Z]{3}$/;
/** Hooguit zoveel valuta's omrekenen (en dus koersen ophalen). */
export const MAX_CURRENCIES = 12;

export type WiseBalance = {
  id: string;
  currency: string;
  /** "STANDARD" = gewone rekening, "SAVINGS" = Jar (potje). */
  type: "STANDARD" | "SAVINGS";
  /** Naam van het potje; null voor een gewone valutarekening. */
  name: string | null;
  /** Bedrag in de eigen valuta (bv. 1234.56). */
  amount: number;
};

export type WiseBalanceEur = WiseBalance & {
  /** Waarde in eurocent; null als de koers ontbreekt. */
  eurCents: number | null;
};

export type WiseTotals = {
  /** Gewone Wise-rekeningen in eurocent (wat omgerekend kon worden). */
  cashCents: number;
  /** Wise-potjes (Jars) in eurocent. */
  savingsCents: number;
  /** Valuta's zonder koers: die tellen NIET mee (nooit stil op een verkeerd bedrag). */
  missingRates: string[];
};

const profileSchema = z.object({
  id: z.number().int().positive(),
  type: z.string(),
});

/** Antwoord van /v2/profiles → het ID van je persoonlijke profiel (of het eerste), of null. */
export function pickProfileId(json: unknown): string | null {
  if (!Array.isArray(json)) return null;
  const profiles = json.flatMap((p) => {
    const r = profileSchema.safeParse(p);
    return r.success ? [r.data] : [];
  });
  const personal = profiles.find((p) => p.type.toUpperCase() === "PERSONAL");
  const chosen = personal ?? profiles[0];
  return chosen ? String(chosen.id) : null;
}

const balanceSchema = z.object({
  id: z.union([z.number(), z.string()]),
  currency: z.string(),
  type: z.string(),
  name: z.string().nullish(),
  visible: z.boolean().optional(),
  amount: z.object({ value: z.number().finite(), currency: z.string() }),
});

/** Antwoord van /v4/profiles/{id}/balances → nagekeken saldi. Kapotte regels worden overgeslagen. */
export function parseBalances(json: unknown): WiseBalance[] | null {
  if (!Array.isArray(json)) return null;
  const out: WiseBalance[] = [];
  for (const item of json.slice(0, 100)) {
    const r = balanceSchema.safeParse(item);
    if (!r.success) continue;
    const b = r.data;
    const currency = b.amount.currency.toUpperCase();
    if (!CURRENCY_RE.test(currency)) continue;
    const type = b.type.toUpperCase();
    if (type !== "STANDARD" && type !== "SAVINGS") continue;
    if (Math.abs(b.amount.value) > 1e12) continue;
    out.push({
      id: String(b.id).slice(0, 40),
      currency,
      type,
      name: b.name ? b.name.trim().slice(0, 60) || null : null,
      amount: b.amount.value,
    });
  }
  // Gewone rekeningen eerst, dan potjes; binnen elk: met geld erop eerst, dan op valuta.
  const rank = (b: WiseBalance) => (b.type === "STANDARD" ? 0 : 2) + (b.amount !== 0 ? 0 : 1);
  return out.sort((a, b) => rank(a) - rank(b) || a.currency.localeCompare(b.currency));
}

const rateSchema = z.array(z.object({ rate: z.number().positive().finite(), source: z.string(), target: z.string() })).min(1);

/** Antwoord van /v1/rates?source=X&target=EUR → koers, of null als het er raar uitziet. */
export function parseRate(json: unknown, source: string): number | null {
  const r = rateSchema.safeParse(json);
  if (!r.success) return null;
  const hit = r.data.find((x) => x.source.toUpperCase() === source && x.target.toUpperCase() === "EUR");
  if (!hit) return null;
  // Gezond-verstand-grens: geen enkele munt is meer dan 100.000 euro per eenheid waard.
  return hit.rate > 0 && hit.rate < 100_000 ? hit.rate : null;
}

/** Welke valuta's een koers nodig hebben (alles behalve EUR, alleen als er geld op staat). */
export function currenciesToConvert(balances: WiseBalance[]): string[] {
  const set = new Set<string>();
  for (const b of balances) if (b.currency !== "EUR" && b.amount !== 0) set.add(b.currency);
  return [...set].sort().slice(0, MAX_CURRENCIES);
}

/** Saldi omrekenen naar eurocent met de gegeven koersen (valuta → euro per eenheid). */
export function toEur(balances: WiseBalance[], rates: Record<string, number | null>): WiseBalanceEur[] {
  return balances.map((b) => {
    if (b.currency === "EUR") return { ...b, eurCents: Math.round(b.amount * 100) };
    if (b.amount === 0) return { ...b, eurCents: 0 };
    const rate = rates[b.currency];
    return { ...b, eurCents: typeof rate === "number" ? Math.round(b.amount * rate * 100) : null };
  });
}

/** Totalen voor het vermogen: rekeningen en potjes apart. */
export function wiseTotals(balances: WiseBalanceEur[]): WiseTotals {
  let cashCents = 0;
  let savingsCents = 0;
  const missing = new Set<string>();
  for (const b of balances) {
    if (b.eurCents === null) {
      missing.add(b.currency);
      continue;
    }
    if (b.type === "SAVINGS") savingsCents += b.eurCents;
    else cashCents += b.eurCents;
  }
  return { cashCents, savingsCents, missingRates: [...missing].sort() };
}

/** "1234.5" + "USD" → "$ 1.234,50" (Belgische notatie, eigen valuta). */
export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("nl-BE", { style: "currency", currency }).format(amount);
  } catch {
    return `${amount.toFixed(2)} ${currency}`;
  }
}

/** Foutmelding voor de gebruiker bij een HTTP-status van Wise. */
export function describeWiseStatus(status: number): string {
  if (status === 401) return "Wise weigert de token: maak een nieuwe aan en zet hem opnieuw in Vercel.";
  if (status === 403) return "Deze Wise-token mag de saldi niet lezen. Controleer of hij bij het juiste profiel hoort.";
  if (status === 404) return "Wise-profiel niet gevonden. Controleer WISE_PROFILE_ID of laat het leeg.";
  if (status === 429) return "Even te veel vragen aan Wise, probeer het straks opnieuw.";
  return "Wise antwoordt niet zoals verwacht.";
}

/* ───────────── Transacties (activiteiten) ───────────── */

/** Vanaf wanneer we je Wise-transacties tonen (wens David: sinds 1 september 2026). */
export const WISE_HISTORY_START = "2026-09-01";

/** Interne verschuivingen tussen je eigen Wise-saldi: geen echte inkomst of uitgave. */
const INTERNAL_TYPES = new Set(["AUTO_CONVERSION", "INTERBALANCE", "CARD_CHECK", "CARD_ORDER", "BANK_DETAILS_ORDER"]);
/** Types die (zonder ander teken) geld binnenbrengen. */
const INCOMING_TYPES = new Set([
  "BALANCE_DEPOSIT",
  "BALANCE_CASHBACK",
  "BALANCE_INTEREST",
  "CARD_CASHBACK",
  "REWARD",
  "FEE_REFUND",
  "EXCESS_REFUND",
  "ACQUIRING_PAYMENT",
  "PAYMENT_REQUEST",
]);

export type WiseTransaction = {
  id: string;
  /** Dag (YYYY-MM-DD, Belgische tijd). */
  date: string;
  /** Leesbare titel, zonder opmaak. */
  title: string;
  type: string;
  /** Bedrag in eigen valuta, positief = binnen, negatief = buiten. */
  amount: number;
  currency: string;
};

const activitySchema = z.object({
  id: z.string().min(1),
  type: z.string(),
  title: z.string().nullish(),
  description: z.string().nullish(),
  primaryAmount: z.string().nullish(),
  status: z.string(),
  createdOn: z.string(),
});

const activitiesSchema = z.object({
  cursor: z.string().nullish(),
  activities: z.array(z.unknown()),
});

/** "<strong>Jan</strong>" → "Jan"; ook &amp; e.d. */
export function stripTags(s: string): string {
  return s
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Wise-bedragtekst → getal en valuta. Bv. "1,000.50 USD", "+ 100 EUR", "<positive>+ 25 EUR</positive>", "− 12.5 EUR".
 * Geeft ook terug of er expliciet een plus- of minteken stond.
 */
export function parseAmountText(text: string): { amount: number; currency: string; sign: 1 | -1 | 0 } | null {
  const raw = text.trim();
  const plain = stripTags(raw);
  const m = /^([+\-−–])?\s*([\d][\d,.\s']*)\s*([A-Z]{3})$/.exec(plain);
  if (!m) return null;
  let sign: 1 | -1 | 0 = m[1] === "+" ? 1 : m[1] ? -1 : 0;
  if (sign === 0 && /<positive>/i.test(raw)) sign = 1;
  if (sign === 0 && /<negative>/i.test(raw)) sign = -1;
  // Wise gebruikt Engelse notatie: komma = duizendtal, punt = decimaal.
  const amount = Number(m[2].replace(/[,\s']/g, ""));
  if (!Number.isFinite(amount) || amount > 1e12) return null;
  return { amount, currency: m[3], sign };
}

/** Eén Wise-activiteit → transactie, of null als ze niet meetelt (geannuleerd, intern, onleesbaar). */
export function toTransaction(item: unknown, dayOf: (iso: string) => string): WiseTransaction | null {
  const r = activitySchema.safeParse(item);
  if (!r.success) return null;
  const a = r.data;
  if (a.status.toUpperCase() !== "COMPLETED") return null;
  const type = a.type.toUpperCase();
  if (INTERNAL_TYPES.has(type)) return null;
  const parsed = a.primaryAmount ? parseAmountText(a.primaryAmount) : null;
  if (!parsed || parsed.amount === 0) return null;
  const titleRaw = a.title ?? "";
  let sign = parsed.sign;
  if (sign === 0 && /<positive>/i.test(titleRaw)) sign = 1;
  if (sign === 0 && /<negative>/i.test(titleRaw)) sign = -1;
  if (sign === 0) sign = INCOMING_TYPES.has(type) ? 1 : -1;
  const when = new Date(a.createdOn);
  if (Number.isNaN(when.getTime())) return null;
  const title = stripTags(titleRaw) || stripTags(a.description ?? "") || type.toLowerCase();
  return {
    id: a.id.slice(0, 120),
    date: dayOf(when.toISOString()),
    title: title.slice(0, 80),
    type,
    amount: sign * parsed.amount,
    currency: parsed.currency,
  };
}

/** Eén pagina activiteiten → transacties + volgende cursor. null = antwoord niet begrepen. */
export function parseActivitiesPage(
  json: unknown,
  dayOf: (iso: string) => string,
): { transactions: WiseTransaction[]; cursor: string | null } | null {
  const r = activitiesSchema.safeParse(json);
  if (!r.success) return null;
  const transactions = r.data.activities.flatMap((a) => {
    const t = toTransaction(a, dayOf);
    return t ? [t] : [];
  });
  const cursor = r.data.cursor && r.data.cursor.length <= 500 ? r.data.cursor : null;
  return { transactions, cursor };
}

export type WiseTransactionEur = WiseTransaction & { eurCents: number | null };

/** Transacties omrekenen naar eurocent (koers van nu, dus bij vreemde munten een benadering). */
export function transactionsToEur(list: WiseTransaction[], rates: Record<string, number | null>): WiseTransactionEur[] {
  return list.map((t) => {
    if (t.currency === "EUR") return { ...t, eurCents: Math.round(t.amount * 100) };
    const rate = rates[t.currency];
    return { ...t, eurCents: typeof rate === "number" ? Math.round(t.amount * rate * 100) : null };
  });
}

export type MonthFlow = { month: string; income: number; expenses: number; net: number; count: number };

/** Alle maanden van `from` (YYYY-MM) t/m `to` (YYYY-MM), oudste eerst. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  while (`${y}-${String(m).padStart(2, "0")}` <= to && out.length < 120) {
    out.push(`${y}-${String(m).padStart(2, "0")}`);
    m += 1;
    if (m === 13) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

/** Inkomsten en uitgaven per maand (eurocent), ook lege maanden. Alleen regels met een bekend eurobedrag. */
export function flowByMonth(
  items: { date: string; cents: number | null }[],
  from: string,
  to: string,
): MonthFlow[] {
  return monthsBetween(from, to).map((month) => {
    let income = 0;
    let expenses = 0;
    let count = 0;
    for (const i of items) {
      if (i.cents === null || i.date.slice(0, 7) !== month) continue;
      count += 1;
      if (i.cents > 0) income += i.cents;
      else expenses += i.cents;
    }
    return { month, income, expenses, net: income + expenses, count };
  });
}
