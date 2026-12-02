import { daysBetween, formatShortDate } from "@/lib/dates";

export const REPEATS = ["none", "monthly", "yearly"] as const;
export type Repeat = (typeof REPEATS)[number];

export const REPEAT_LABELS: Record<Repeat, string> = {
  none: "Eenmalig",
  monthly: "Maandelijks",
  yearly: "Jaarlijks",
};

export type Payment = {
  id: string;
  name: string;
  amount_cents: number | null;
  due_date: string;
  repeat: Repeat;
  anchor_day: number | null;
  paid_at: string | null;
  created_at: string;
};

/** Binnen hoeveel dagen een betaling op Vandaag verschijnt. */
export const SOON_DAYS = 7;

function daysInMonth(year: number, month1: number): number {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}

function iso(year: number, month1: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** Dag van de maand uit een YYYY-MM-DD. */
export function dayOf(date: string): number {
  return Number(date.slice(8, 10));
}

/**
 * Volgende vervaldatum na `due`. Houdt de oorspronkelijke dag van de maand vast
 * (anchorDay), maar valt terug op de laatste dag van een korte maand.
 * Eenmalig → zelfde datum (er komt geen volgende).
 */
export function nextDueDate(due: string, repeat: Repeat, anchorDay: number | null): string {
  if (repeat === "none") return due;
  const year = Number(due.slice(0, 4));
  const month = Number(due.slice(5, 7));
  const anchor = anchorDay ?? dayOf(due);

  let y = year;
  let m = month;
  if (repeat === "monthly") {
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  } else {
    y += 1;
  }
  return iso(y, m, Math.min(anchor, daysInMonth(y, m)));
}

/** Staat deze betaling nog open? Terugkerende betalingen zijn altijd open. */
export function isOpen(p: Payment): boolean {
  return p.repeat !== "none" || !p.paid_at;
}

export type PaymentGroups = {
  overdue: Payment[];
  soon: Payment[]; // vandaag t/m SOON_DAYS
  later: Payment[];
  paid: Payment[]; // eenmalig en betaald
};

const byDue = (a: Payment, b: Payment) =>
  a.due_date.localeCompare(b.due_date) || a.name.localeCompare(b.name);

export function groupPayments(payments: Payment[], today: string): PaymentGroups {
  const groups: PaymentGroups = { overdue: [], soon: [], later: [], paid: [] };
  for (const p of payments) {
    if (!isOpen(p)) groups.paid.push(p);
    else if (p.due_date < today) groups.overdue.push(p);
    else if (daysBetween(today, p.due_date) <= SOON_DAYS) groups.soon.push(p);
    else groups.later.push(p);
  }
  groups.overdue.sort(byDue);
  groups.soon.sort(byDue);
  groups.later.sort(byDue);
  groups.paid.sort((a, b) => (b.paid_at ?? "").localeCompare(a.paid_at ?? ""));
  return groups;
}

/** Wat Vandaag toont: alles te laat plus alles binnen 7 dagen. */
export function dueSoon(payments: Payment[], today: string): Payment[] {
  const g = groupPayments(payments, today);
  return [...g.overdue, ...g.soon];
}

export type PaymentTone = "overdue" | "today" | "soon" | "later";

export function paymentDueLabel(
  dueDate: string,
  today: string,
): { text: string; tone: PaymentTone } {
  const diff = daysBetween(today, dueDate);
  if (diff < 0) {
    const late = -diff;
    return { text: late === 1 ? "1 dag te laat" : `${late} dagen te laat`, tone: "overdue" };
  }
  if (diff === 0) return { text: "Vandaag", tone: "today" };
  if (diff === 1) return { text: "Morgen", tone: "soon" };
  if (diff <= SOON_DAYS) return { text: `Over ${diff} dagen · ${formatShortDate(dueDate, today)}`, tone: "soon" };
  return { text: formatShortDate(dueDate, today), tone: "later" };
}

/** Bedrag in euro, Belgische notatie: "€ 9,99". */
export function formatEuro(cents: number): string {
  return new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" }).format(cents / 100);
}

/** Gemiddelde vaste last per maand: maandelijks + jaarlijks/12. Eenmalige betalingen tellen niet mee. */
export function monthlyRecurringCents(payments: Payment[]): number {
  let total = 0;
  for (const p of payments) {
    if (p.amount_cents === null) continue;
    if (p.repeat === "monthly") total += p.amount_cents;
    else if (p.repeat === "yearly") total += p.amount_cents / 12;
  }
  return Math.round(total);
}

/** Eurocent → tekst voor een invoerveld: 999 → "9,99", leeg bij geen bedrag. */
export function centsToInput(cents: number | null): string {
  if (cents === null) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}

export type Upcoming = { cents: number; count: number; unknown: number };

/**
 * Wat er tot en met `end` nog betaald moet worden (open betalingen, ook te late).
 * Terugkerende betalingen tellen elke keer dat ze in die periode vallen. Zonder bedrag → `unknown`.
 */
export function upcomingCost(payments: Payment[], end: string): Upcoming {
  const out: Upcoming = { cents: 0, count: 0, unknown: 0 };
  for (const p of payments) {
    if (!isOpen(p)) continue;
    let due = p.due_date;
    for (let i = 0; i < 400 && due <= end; i++) {
      if (p.amount_cents === null) out.unknown++;
      else out.cents += p.amount_cents;
      out.count++;
      if (p.repeat === "none") break;
      const next = nextDueDate(due, p.repeat, p.anchor_day);
      if (next <= due) break;
      due = next;
    }
  }
  return out;
}

export const REPEAT_WORD: Record<Repeat, string> = { none: "", monthly: "maandelijks", yearly: "jaarlijks" };

/**
 * De uitgave die in de Boekhouding komt als je een betaling aanvinkt.
 * Altijd negatief (geld gaat eraf). Zonder bedrag → null: dan valt er niets te boeken.
 */
export function paymentLedgerRow(
  payment: Pick<Payment, "id" | "name" | "amount_cents" | "repeat">,
  paidOn: string,
): { entry_date: string; amount_cents: number; category: "other"; source: "other"; payment_id: string; description: string } | null {
  if (payment.amount_cents === null || payment.amount_cents === 0) return null;
  const word = REPEAT_WORD[payment.repeat];
  const name = payment.name.trim().slice(0, 100);
  return {
    entry_date: paidOn,
    amount_cents: -Math.abs(payment.amount_cents),
    category: "other",
    source: "other",
    payment_id: payment.id,
    description: `Betaling: ${name}${word ? ` (${word})` : ""}`,
  };
}
