/**
 * Pure rekenregels voor de trading-kalender. Alle bedragen zijn USD-cent (gehele getallen).
 * Datums zijn kalenderdata (YYYY-MM-DD) zonder tijdzone.
 */

export type TradeImage = { id: string };

/** Gegevens van een trade die automatisch uit NinjaTrader kwam (via de trading-coach). */
export type AutoDetails = {
  account: string | null;
  instrument: string | null;
  direction: "long" | "short" | null;
  contracts: number | null;
  entry_time: string | null;
  exit_time: string | null;
  duration_seconds: number | null;
  entry_price: number | null;
  exit_price: number | null;
  be_threshold_usd: number | null;
  /** Instap binnen 09:00 - 11:30 New York-tijd (= 15:00 - 17:30 Brussel, schuift mee met zomer/wintertijd). */
  in_window: boolean | null;
  /** Gesloten door de add-on, niet door jou. */
  forced_close: boolean | null;
  /** Vooraf gemeld bij de coach ("Ik wil een trade nemen"). */
  announced: boolean | null;
};

export type Trade = {
  id: string;
  trade_date: string;
  pnl_cents: number;
  /** Telt als breakeven (BE) in plaats van TP (bij winst) of SL (bij verlies). Nooit bij exact 0. */
  breakeven: boolean;
  note: string | null;
  /** Afbeeldingen van deze trade, in volgorde van toevoegen. */
  images: TradeImage[];
  created_at: string;
  /** "auto" = automatisch gelogd: resultaat staat vast, alleen notitie en afbeeldingen mogen erbij. */
  source?: "manual" | "auto";
  auto?: AutoDetails | null;
};

export type DayTotal = { sum: number; count: number };

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** "2026-10" of terugval op de maand van vandaag. */
export function parseMonth(value: string | null | undefined, today: string): string {
  if (value && MONTH_RE.test(value)) {
    const year = Number(value.slice(0, 4));
    if (year >= 2000 && year <= 2100) return value;
  }
  return today.slice(0, 7);
}

export function shiftMonth(ym: string, delta: number): string {
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  const index = year * 12 + (month - 1) + delta;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}`;
}

function isoDate(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getUTCFullYear()).padStart(4, "0")}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

const DAY_MS = 86_400_000;

export function firstDayOfMonth(ym: string): string {
  return `${ym}-01`;
}

export function lastDayOfMonth(ym: string): string {
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  return isoDate(Date.UTC(year, month, 0));
}

export type GridDay = { date: string; inMonth: boolean };

/** Weken (maandag eerst) die de maand volledig bedekken. */
export function monthGrid(ym: string): GridDay[][] {
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  const first = Date.UTC(year, month - 1, 1);
  const last = Date.UTC(year, month, 0);
  const offset = (new Date(first).getUTCDay() + 6) % 7;
  const start = first - offset * DAY_MS;

  const weeks: GridDay[][] = [];
  for (let w = 0; start + w * 7 * DAY_MS <= last; w++) {
    const week: GridDay[] = [];
    for (let d = 0; d < 7; d++) {
      const ms = start + (w * 7 + d) * DAY_MS;
      week.push({ date: isoDate(ms), inMonth: ms >= first && ms <= last });
    }
    weeks.push(week);
  }
  return weeks;
}

/** ISO-weeknummer (week 1 bevat de eerste donderdag van het jaar). */
export function isoWeek(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1, d));
  const dayNr = (target.getUTCDay() + 6) % 7;
  target.setUTCDate(target.getUTCDate() - dayNr + 3);
  const firstThursday = new Date(Date.UTC(target.getUTCFullYear(), 0, 4));
  const diff = (target.getTime() - firstThursday.getTime()) / DAY_MS;
  return 1 + Math.round((diff - 3 + ((firstThursday.getUTCDay() + 6) % 7)) / 7);
}

export function totalsByDay(trades: Trade[]): Map<string, DayTotal> {
  const map = new Map<string, DayTotal>();
  for (const t of trades) {
    const current = map.get(t.trade_date) ?? { sum: 0, count: 0 };
    current.sum += t.pnl_cents;
    current.count += 1;
    map.set(t.trade_date, current);
  }
  return map;
}

export type WeekRow = {
  week: number;
  from: string; // eerste dag van deze week binnen de maand
  to: string; // laatste dag van deze week binnen de maand
  sum: number;
  count: number;
};

/** Weektotalen. Alleen dagen binnen de getoonde maand tellen mee. */
export function weekRows(grid: GridDay[][], totals: Map<string, DayTotal>): WeekRow[] {
  const rows: WeekRow[] = [];
  for (const week of grid) {
    const days = week.filter((d) => d.inMonth);
    if (days.length === 0) continue;
    let sum = 0;
    let count = 0;
    for (const d of days) {
      const t = totals.get(d.date);
      if (t) {
        sum += t.sum;
        count += t.count;
      }
    }
    rows.push({
      week: isoWeek(days[0].date),
      from: days[0].date,
      to: days[days.length - 1].date,
      sum,
      count,
    });
  }
  return rows;
}

export type MonthStats = {
  sum: number;
  count: number;
  greenDays: number;
  redDays: number;
};

export function monthStats(totals: Map<string, DayTotal>, ym: string): MonthStats {
  const stats: MonthStats = { sum: 0, count: 0, greenDays: 0, redDays: 0 };
  for (const [date, t] of totals) {
    if (!date.startsWith(`${ym}-`)) continue;
    stats.sum += t.sum;
    stats.count += t.count;
    if (t.sum > 0) stats.greenDays++;
    else if (t.sum < 0) stats.redDays++;
  }
  return stats;
}

/** "+$120,50", "−$45,00", "$0". whole = zonder centen (voor krappe kalendervakjes). */
export function formatUsd(cents: number, whole = false): string {
  const abs = Math.abs(cents) / 100;
  const body = new Intl.NumberFormat("nl-BE", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(whole ? Math.round(abs) : abs);
  const sign = cents > 0 ? "+" : cents < 0 ? "−" : "";
  return `${sign}$${body}`;
}

export type PnlTone = "win" | "loss" | "flat";
export function pnlTone(cents: number): PnlTone {
  return cents > 0 ? "win" : cents < 0 ? "loss" : "flat";
}

/** "oktober 2026" */
export function monthLabel(ym: string): string {
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  return new Intl.DateTimeFormat("nl-BE", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

/** Eurocent → tekst voor een invoerveld: 12050 → "120,50", -4500 → "-45,00". */
export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2).replace(".", ",");
}

/** TP = winst, SL = verlies, BE = breakeven (een winst of verlies dat jij zo markeert, of exact 0). */
export type Outcome = "tp" | "sl" | "be";

export const OUTCOME_LABEL: Record<Outcome, string> = { tp: "TP", sl: "SL", be: "BE" };

export function outcomeOf(pnlCents: number, breakeven: boolean): Outcome {
  if (pnlCents === 0 || breakeven) return "be";
  return pnlCents > 0 ? "tp" : "sl";
}

/** Winst en verlies kunnen als BE worden opgeslagen; bij exact 0 is het altijd BE en is de keuze overbodig. */
export function storedBreakeven(pnlCents: number, wantsBreakeven: boolean): boolean {
  return pnlCents !== 0 && wantsBreakeven;
}

export type OutcomeCount = Record<Outcome, number>;

export function outcomesByDay(trades: Trade[]): Map<string, OutcomeCount> {
  const map = new Map<string, OutcomeCount>();
  for (const t of trades) {
    const current = map.get(t.trade_date) ?? { tp: 0, sl: 0, be: 0 };
    current[outcomeOf(t.pnl_cents, t.breakeven)] += 1;
    map.set(t.trade_date, current);
  }
  return map;
}

/** "TP", "2 SL · BE": de uitkomsten van een dag in één korte regel (leeg = geen trades). */
export function outcomeSummary(count: OutcomeCount): string {
  return (["tp", "sl", "be"] as const)
    .filter((o) => count[o] > 0)
    .map((o) => (count[o] > 1 ? `${count[o]} ${OUTCOME_LABEL[o]}` : OUTCOME_LABEL[o]))
    .join(" · ");
}

/**
 * Draait het teken van een ingetypt resultaat om ("120" ↔ "-120"). Voor gsm's waar het
 * cijfertoetsenbord geen minteken heeft. Leeg wordt "-", zodat je daarna het bedrag typt.
 */
export function flipSign(input: string): string {
  const value = input.trim();
  if (value.startsWith("-")) return value.slice(1).trimStart();
  if (value.startsWith("+")) return `-${value.slice(1).trimStart()}`;
  return `-${value}`;
}
