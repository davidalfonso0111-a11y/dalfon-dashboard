import { TIME_ZONE, addDays, isValidISODate } from "@/lib/dates";

/**
 * Pure hulpfuncties voor de agenda: tijdzone Brussel, maandraster, indelen per dag.
 * Opslag is UTC (tijdstippen); alles wat je ziet en invult is Belgische tijd.
 */

export type EventKind = "afspraak" | "herinnering";

export type CalendarEvent = {
  id: string;
  title: string;
  kind: EventKind;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  notes: string | null;
  remind_minutes_before: number | null;
  source: "dashboard" | "bot";
  series_id?: string | null;
};

export type EventRepeat = "daily" | "weekly" | "monthly" | "yearly";

/** Hoeveel keer een reeks vooruit wordt aangemaakt: ongeveer een kwartaal tot vijf jaar. */
const REPEAT_COUNT: Record<EventRepeat, number> = { daily: 90, weekly: 52, monthly: 24, yearly: 5 };

export const REPEAT_OPTIONS = [
  { value: "", label: "Niet herhalen" },
  { value: "daily", label: "Elke dag (3 maanden vooruit)" },
  { value: "weekly", label: "Elke week (1 jaar vooruit)" },
  { value: "monthly", label: "Elke maand (2 jaar vooruit)" },
  { value: "yearly", label: "Elk jaar (5 jaar vooruit)" },
] as const;

/** De datums van een reeks, te beginnen bij de eerste. De 31e wordt in een kortere maand de laatste dag. */
export function repeatDates(first: string, repeat: EventRepeat | null): string[] {
  if (!repeat) return [first];
  const [y, m, d] = first.split("-").map(Number);
  return Array.from({ length: REPEAT_COUNT[repeat] }, (_, i) => {
    if (repeat === "daily") return addDays(first, i);
    if (repeat === "weekly") return addDays(first, i * 7);
    const months = repeat === "monthly" ? i : i * 12;
    const last = new Date(Date.UTC(y, m + months, 0)).getUTCDate();
    return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
  });
}

export type Deadline = { id: string; title: string; due_date: string; done: boolean };

export type DayItem =
  | { type: "event"; date: string; sortKey: string; event: CalendarEvent }
  | { type: "deadline"; date: string; sortKey: string; deadline: Deadline };

export const REMINDER_OPTIONS = [
  { value: "", label: "Geen melding" },
  { value: "0", label: "Op het moment zelf" },
  { value: "10", label: "10 minuten vooraf" },
  { value: "30", label: "30 minuten vooraf" },
  { value: "60", label: "1 uur vooraf" },
  { value: "1440", label: "1 dag vooraf" },
] as const;

const PARTS = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function partsOf(ms: number): { date: string; time: string; asUtcMs: number } {
  const p = Object.fromEntries(PARTS.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  const time = `${p.hour}:${p.minute}`;
  const asUtcMs = Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day), Number(p.hour), Number(p.minute));
  return { date, time, asUtcMs };
}

/** Datum (YYYY-MM-DD) van een tijdstip in Belgische tijd. */
export function dateInBrussels(iso: string): string {
  return partsOf(new Date(iso).getTime()).date;
}

/** Tijd (HH:MM) van een tijdstip in Belgische tijd. */
export function timeInBrussels(iso: string): string {
  return partsOf(new Date(iso).getTime()).time;
}

/** Belgische datum + tijd → UTC-tijdstip (ISO). Houdt rekening met zomer- en wintertijd. */
export function brusselsToISO(date: string, time: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wanted = Date.UTC(y, m - 1, d, hh, mm);
  let guess = wanted;
  // Twee keer bijstellen is genoeg, ook rond de overgang naar zomer- of wintertijd.
  for (let i = 0; i < 2; i++) {
    guess = wanted - (partsOf(guess).asUtcMs - guess);
  }
  return new Date(guess).toISOString();
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** Maand uit de adresbalk; bij onzin de maand van vandaag. */
export function parseMonth(value: string | undefined, today: string): string {
  return value && MONTH_RE.test(value) ? value : today.slice(0, 7);
}

/** Dag uit de adresbalk; bij onzin niets. */
export function parseDay(value: string | undefined): string | null {
  return value && isValidISODate(value) ? value : null;
}

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthTitle(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat("nl-BE", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y, m - 1, 1)),
  );
}

/** Weken (maandag eerst) die de hele maand dekken, inclusief de dagen van de buurmaanden. */
export function monthGrid(ym: string): string[][] {
  const first = `${ym}-01`;
  const [y, m] = ym.split("-").map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
  const start = addDays(first, -dow);
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const weeks = Math.ceil((dow + daysInMonth) / 7);
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(start, w * 7 + d)));
}

/** Eerste en laatste dag van het raster, voor het laden. */
export function gridRange(ym: string): { from: string; to: string } {
  const grid = monthGrid(ym);
  return { from: grid[0][0], to: grid[grid.length - 1][6] };
}

/** Deadlines eerst, dan hele-dag-afspraken, dan op tijd. */
export function groupByDay(events: CalendarEvent[], deadlines: Deadline[]): Map<string, DayItem[]> {
  const map = new Map<string, DayItem[]>();
  const push = (item: DayItem) => {
    const list = map.get(item.date);
    if (list) list.push(item);
    else map.set(item.date, [item]);
  };
  for (const deadline of deadlines) {
    push({ type: "deadline", date: deadline.due_date, sortKey: `0-${deadline.title}`, deadline });
  }
  for (const event of events) {
    const date = dateInBrussels(event.starts_at);
    const sortKey = event.all_day ? `1-${event.title}` : `2-${timeInBrussels(event.starts_at)}-${event.title}`;
    push({ type: "event", date, sortKey, event });
  }
  for (const list of map.values()) list.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
  return map;
}

export function reminderLabel(minutes: number | null): string | null {
  if (minutes === null) return null;
  const known = REMINDER_OPTIONS.find((o) => o.value === String(minutes));
  if (known) return known.label;
  return `${minutes} minuten vooraf`;
}
