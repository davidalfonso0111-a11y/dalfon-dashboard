/**
 * Boekhouding: bankbetalingen naast eigen regels leggen, maandoverzicht en schulden.
 * Puur en testbaar. Bedragen in eurocent: positief = ontvangen, negatief = uitgegeven.
 */
import { addDays } from "@/lib/dates";
import {
  CATEGORY_LABEL,
  SOURCE_LABEL,
  countsInResult,
  type Category,
  type LedgerEntry,
  type PaidWith,
  type Source,
} from "@/lib/ledger/logic";

export type Bank = "wise" | "ing";

export type BankTx = {
  /** "wise:<id>" of "ing:<id>": blijft hetzelfde bij opnieuw ophalen. */
  ref: string;
  bank: Bank;
  date: string;
  title: string;
  cents: number;
};

export type Receipt = {
  id: string;
  ledger_entry_id: string | null;
  image_path: string | null;
  merchant: string;
  receipt_date: string;
  total_cents: number;
  vat_cents: number | null;
  status: "check" | "booked";
  check_reason: string | null;
  paid_with: PaidWith | null;
};

export type Line = {
  key: string;
  date: string;
  title: string;
  cents: number;
  category: Category;
  source: Source;
  client: string | null;
  paid: PaidWith | null;
  /** Eigen regel; null = alleen bij de bank bekend. */
  entry: LedgerEntry | null;
  receipt: Receipt | null;
  bankRef: string | null;
};

const dayDiff = (a: string, b: string) => Math.round((Date.parse(a) - Date.parse(b)) / 86_400_000);

/**
 * Overschrijvingen tussen je eigen rekeningen (Wise ↔ ING): hetzelfde bedrag eruit bij de ene en erin
 * bij de andere, binnen 3 dagen. Die tellen niet als inkomst of uitgave.
 */
export function ownTransfers(txs: BankTx[]): Set<string> {
  const used = new Set<string>();
  const out = txs.filter((t) => t.cents < 0).sort((a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref));
  for (const o of out) {
    const hit = txs
      .filter((i) => i.cents === -o.cents && i.bank !== o.bank && !used.has(i.ref) && dayDiff(i.date, o.date) >= 0 && dayDiff(i.date, o.date) <= 3)
      .sort((a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref))[0];
    if (hit) used.add(o.ref).add(hit.ref);
  }
  return used;
}

/**
 * Eén lijst: je eigen regels, plus de bankbetalingen waar nog geen regel voor is.
 * Een regel en een betaling horen samen bij hetzelfde bedrag, van 1 dag vóór tot 5 dagen na de datum van de regel.
 */
export function buildLines(entries: LedgerEntry[], txs: BankTx[], receipts: Receipt[]): Line[] {
  const receiptFor = new Map(receipts.filter((r) => r.ledger_entry_id).map((r) => [r.ledger_entry_id as string, r]));
  const byRef = new Map(txs.map((t) => [t.ref, t]));
  const taken = new Set(entries.map((e) => e.bank_ref).filter((r): r is string => !!r));
  const matched = new Map<string, BankTx>();

  for (const e of [...entries].sort((a, b) => a.entry_date.localeCompare(b.entry_date) || a.created_at.localeCompare(b.created_at))) {
    if (e.bank_ref) {
      const t = byRef.get(e.bank_ref);
      if (t) matched.set(e.id, t);
      continue;
    }
    if (e.paid_with === "cash") continue;
    const best = txs
      .filter((t) => !taken.has(t.ref) && t.cents === e.amount_cents && (!e.paid_with || t.bank === e.paid_with))
      .filter((t) => t.date >= addDays(e.entry_date, -1) && t.date <= addDays(e.entry_date, 5))
      .sort((a, b) => Math.abs(dayDiff(a.date, e.entry_date)) - Math.abs(dayDiff(b.date, e.entry_date)) || a.ref.localeCompare(b.ref))[0];
    if (best) {
      taken.add(best.ref);
      matched.set(e.id, best);
    }
  }

  const lines: Line[] = entries.map((e) => ({
    key: e.id,
    date: e.entry_date,
    title: e.description,
    cents: e.amount_cents,
    category: e.category,
    source: e.source,
    client: e.client ?? (e.source === "projects" && e.amount_cents > 0 ? (e.project_name ?? null) : null),
    paid: e.paid_with ?? matched.get(e.id)?.bank ?? null,
    entry: e,
    receipt: receiptFor.get(e.id) ?? null,
    bankRef: matched.get(e.id)?.ref ?? e.bank_ref ?? null,
  }));

  const rest = txs.filter((t) => !taken.has(t.ref));
  const transfers = ownTransfers(rest);
  for (const t of rest) {
    if (transfers.has(t.ref) || t.cents === 0) continue;
    lines.push({
      key: t.ref,
      date: t.date,
      title: t.title,
      cents: t.cents,
      category: "other",
      source: "other",
      client: null,
      paid: t.bank,
      entry: null,
      receipt: null,
      bankRef: t.ref,
    });
  }
  return lines.sort((a, b) => b.date.localeCompare(a.date) || a.key.localeCompare(b.key));
}

export type Badge = "bon" | "missing" | "auto" | "own";
export function badgeOf(line: Line): Badge {
  if (line.receipt) return "bon";
  if (line.cents > 0) return line.bankRef ? "auto" : "own";
  return countsInResult(line.category) ? "missing" : "own";
}

/** Waar de regel bij hoort, in gewone woorden: de klant of bron bij inkomsten, de categorie bij uitgaven. */
export function lineGroup(line: Line): string {
  if (!countsInResult(line.category)) return CATEGORY_LABEL[line.category];
  return line.cents > 0 ? (line.client ?? SOURCE_LABEL[line.source]) : CATEGORY_LABEL[line.category];
}

/** De laatste `count` maanden tot en met `last` ("YYYY-MM"), oudste eerst. */
export function lastMonths(last: string, count: number): string[] {
  const [y, m] = [Number(last.slice(0, 4)), Number(last.slice(5, 7))];
  return Array.from({ length: count }, (_, i) => new Date(Date.UTC(y, m - count + i, 1)).toISOString().slice(0, 7));
}

export type ReceivedRow = { label: string; sub: boolean; values: number[]; total: number };

const SOURCE_ORDER: Source[] = ["work", "trading", "projects", "clipping", "ai", "other"];

/** "Ontvangen per maand": per bron, onder Projecten per klant. Laatste rij = totaal. */
export function receivedByMonth(lines: Line[], months: string[]): { rows: ReceivedRow[]; totals: number[] } {
  const income = lines.filter((l) => l.cents > 0 && countsInResult(l.category));
  const sum = (list: Line[]) => months.map((m) => list.reduce((n, l) => n + (l.date.slice(0, 7) === m ? l.cents : 0), 0));
  const row = (label: string, list: Line[], sub = false): ReceivedRow => {
    const values = sum(list);
    return { label, sub, values, total: values.reduce((a, b) => a + b, 0) };
  };
  const rows: ReceivedRow[] = [];
  for (const source of SOURCE_ORDER) {
    const list = income.filter((l) => l.source === source);
    const main = row(SOURCE_LABEL[source], list);
    if (main.total === 0) continue;
    rows.push(main);
    if (source !== "projects") continue;
    const clients = [...new Set(list.map((l) => l.client ?? "Zonder klant"))];
    rows.push(
      ...clients
        .map((c) => row(c, list.filter((l) => (l.client ?? "Zonder klant") === c), true))
        .filter((r) => r.total !== 0)
        .sort((a, b) => b.total - a.total),
    );
  }
  return { rows, totals: sum(income) };
}

export type Debt = { name: string; total_cents: number; paid_cents: number; due_date: string | null; urgency: "hoog" | "normaal" | "laag" | null };
export type OpenDebt = { name: string; restCents: number; due: string | null; days: number | null; label: "hoog" | "normaal" | "laag" };

/** Zelfde regel als Eunice: binnen 14 dagen of voorbij = hoog; anders wat je zelf koos; anders >45 dagen = laag, rest normaal. */
export function openDebts(debts: Debt[], today: string): OpenDebt[] {
  const order = ["hoog", "normaal", "laag"];
  return debts
    .filter((d) => d.paid_cents < d.total_cents)
    .map((d) => {
      const days = d.due_date ? dayDiff(d.due_date, today) : null;
      const label: OpenDebt["label"] = days !== null && days <= 14 ? "hoog" : (d.urgency ?? (days !== null && days > 45 ? "laag" : "normaal"));
      return { name: d.name, restCents: d.total_cents - d.paid_cents, due: d.due_date, days, label };
    })
    .sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label) || (a.days ?? 99999) - (b.days ?? 99999));
}
