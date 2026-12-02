/**
 * Eén periodefilter voor de hele app: vandaag, deze week, deze maand, 6 maanden, dit jaar of alles.
 * Kalenderperiodes (België): de week begint op maandag. Pure functies, testbaar.
 */
import { addDays } from "@/lib/dates";

export const PERIODS = ["dag", "week", "maand", "6m", "jaar", "alles"] as const;
export type Period = (typeof PERIODS)[number];

export const DEFAULT_PERIOD: Period = "maand";

export const PERIOD_LABEL: Record<Period, string> = {
  dag: "Vandaag",
  week: "Week",
  maand: "Maand",
  "6m": "6 maanden",
  jaar: "Jaar",
  alles: "Alles",
};

/** Kortere labels voor smalle schermen (gsm). */
export const PERIOD_SHORT: Record<Period, string> = {
  dag: "Vandaag",
  week: "Week",
  maand: "Maand",
  "6m": "6 mnd",
  jaar: "Jaar",
  alles: "Alles",
};

/** In een zin: "vandaag", "deze week", ... */
export const PERIOD_PHRASE: Record<Period, string> = {
  dag: "vandaag",
  week: "deze week",
  maand: "deze maand",
  "6m": "de laatste 6 maanden",
  jaar: "dit jaar",
  alles: "in totaal",
};

/** Voor betalingen die nog moeten komen: "vandaag", "deze week", ... */
export const PERIOD_AHEAD_PHRASE: Record<Period, string> = {
  dag: "vandaag",
  week: "deze week",
  maand: "deze maand",
  "6m": "de komende 6 maanden",
  jaar: "dit jaar",
  alles: "allemaal",
};

export function parsePeriod(value: string | string[] | undefined | null, fallback: Period = DEFAULT_PERIOD): Period {
  const v = Array.isArray(value) ? value[0] : value;
  return (PERIODS as readonly string[]).includes(v ?? "") ? (v as Period) : fallback;
}

function weekday(iso: string): number {
  // 0 = maandag … 6 = zondag
  return (new Date(`${iso}T00:00:00Z`).getUTCDay() + 6) % 7;
}

function monthStart(iso: string, monthsBack = 0): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7)) - 1 - monthsBack;
  const d = new Date(Date.UTC(y, m, 1));
  return d.toISOString().slice(0, 10);
}

function monthEnd(iso: string, monthsAhead = 0): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7)) + monthsAhead;
  return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
}

export type Range = { from: string; to: string };

/** Zelfde dag, `delta` maanden verder; valt terug op de laatste dag van een korte maand. */
function shiftMonths(iso: string, delta: number): string {
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7)) - 1 + delta;
  const day = Number(iso.slice(8, 10));
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(day, last))).toISOString().slice(0, 10);
}

/** Verleden: van het begin van de periode tot en met vandaag. "alles" = vanaf 2000. */
export function periodRange(period: Period, today: string): Range {
  switch (period) {
    case "dag":
      return { from: today, to: today };
    case "week":
      return { from: addDays(today, -weekday(today)), to: today };
    case "maand":
      return { from: monthStart(today), to: today };
    case "6m":
      return { from: monthStart(today, 5), to: today };
    case "jaar":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
    case "alles":
      return { from: "2000-01-01", to: today };
  }
}

/** Dezelfde periode net ervoor, even lang (om te vergelijken). Null bij "alles". */
export function previousRange(period: Period, today: string): Range | null {
  if (period === "alles") return null;
  const { from, to } = periodRange(period, today);
  // Maand, 6 maanden en jaar: dezelfde dagen in de vorige maand / het vorige halfjaar / jaar.
  const months = period === "maand" ? 1 : period === "6m" ? 6 : period === "jaar" ? 12 : 0;
  if (months > 0) return { from: shiftMonths(from, -months), to: shiftMonths(to, -months) };
  const length = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
  const prevTo = addDays(from, -1);
  return { from: addDays(prevTo, -length), to: prevTo };
}

/** Vooruit (voor betalingen): tot en met het einde van de periode. */
export function periodEnd(period: Period, today: string): string {
  switch (period) {
    case "dag":
      return today;
    case "week":
      return addDays(today, 6 - weekday(today));
    case "maand":
      return monthEnd(today);
    case "6m":
      return monthEnd(today, 5);
    case "jaar":
      return `${today.slice(0, 4)}-12-31`;
    case "alles":
      return "2100-12-31";
  }
}

export function inRange(date: string, range: Range): boolean {
  const d = date.slice(0, 10);
  return d >= range.from && d <= range.to;
}

export type Bucket = { key: string; label: string; from: string; to: string };

const MONTHS = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

function dayLabel(iso: string): string {
  return `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]}`;
}

/**
 * Staafjes voor een grafiek bij deze periode:
 * vandaag/week → laatste 14 dagen per dag, maand → dagen van deze maand,
 * 6 maanden / jaar → per maand, alles → per jaar (vanaf het eerste jaar met data).
 */
export function periodBuckets(period: Period, today: string, firstDate?: string | null): Bucket[] {
  const out: Bucket[] = [];
  if (period === "dag" || period === "week") {
    for (let i = 13; i >= 0; i--) {
      const d = addDays(today, -i);
      out.push({ key: d, label: dayLabel(d), from: d, to: d });
    }
    return out;
  }
  if (period === "maand") {
    for (let d = monthStart(today); d <= today; d = addDays(d, 1)) out.push({ key: d, label: dayLabel(d), from: d, to: d });
    return out;
  }
  if (period === "6m" || period === "jaar") {
    const count = period === "6m" ? 6 : Number(today.slice(5, 7));
    for (let i = count - 1; i >= 0; i--) {
      const from = monthStart(today, i);
      const to = i === 0 ? today : monthEnd(from);
      out.push({ key: from.slice(0, 7), label: `${MONTHS[Number(from.slice(5, 7)) - 1]} ${from.slice(2, 4)}`, from, to });
    }
    return out;
  }
  const lastYear = Number(today.slice(0, 4));
  const firstYear = Math.max(lastYear - 9, Math.min(lastYear, Number((firstDate ?? today).slice(0, 4))));
  for (let y = firstYear; y <= lastYear; y++) {
    out.push({ key: String(y), label: String(y), from: `${y}-01-01`, to: y === lastYear ? today : `${y}-12-31` });
  }
  return out;
}

/** Som per bucket. */
export function sumByBucket<T>(items: T[], buckets: Bucket[], date: (t: T) => string, value: (t: T) => number): number[] {
  return buckets.map((b) => items.reduce((s, t) => (inRange(date(t), b) ? s + value(t) : s), 0));
}

/** Link met ?periode=… en de andere zoekparameters behouden. Standaardperiode = zonder parameter. */
export function periodHref(
  path: string,
  period: Period,
  keep: Record<string, string | undefined> = {},
  fallback: Period = DEFAULT_PERIOD,
): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(keep)) if (v) params.set(k, v);
  if (period !== fallback) params.set("periode", period);
  const q = params.toString();
  return q ? `${path}?${q}` : path;
}
