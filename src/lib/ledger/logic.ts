/** Boekhouding: pure rekenregels, los van de database (testbaar). Bedragen in eurocent. */

export const CATEGORIES = ["account", "payout", "tools", "advice", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  account: "Accounts en challenges",
  payout: "Payouts",
  tools: "Software en tools",
  advice: "Advies en boekhouding",
  other: "Overig",
};

/** Bron: waar het geld vandaan komt (of waarvoor het uitgegeven werd). */
export const SOURCES = ["trading", "ai", "clipping", "projects", "other"] as const;
export type Source = (typeof SOURCES)[number];

export const SOURCE_LABEL: Record<Source, string> = {
  trading: "Trading",
  ai: "AI",
  clipping: "Clipping",
  projects: "Projecten",
  other: "Andere",
};

/** Negatief = uitgave, positief = inkomst. */
export type LedgerEntry = {
  id: string;
  entry_month: string; // YYYY-MM-01
  entry_date: string; // YYYY-MM-DD
  amount_cents: number;
  category: Category;
  source: Source;
  project_id: string | null;
  description: string;
  created_at: string;
};

export type Totals = { income: number; expenses: number; net: number; count: number };

export function totalsOf(entries: Pick<LedgerEntry, "amount_cents">[]): Totals {
  let income = 0;
  let expenses = 0;
  for (const e of entries) {
    if (e.amount_cents > 0) income += e.amount_cents;
    else expenses += e.amount_cents;
  }
  return { income, expenses, net: income + expenses, count: entries.length };
}

export type MonthGroup = Totals & {
  month: string; // YYYY-MM
  entries: LedgerEntry[];
  /** Saldo van de start tot en met deze maand. */
  cumulative: number;
};

/** Per maand, nieuwste maand bovenaan; binnen een maand inkomsten eerst, dan de grootste uitgaven. */
export function groupByMonth(entries: LedgerEntry[]): MonthGroup[] {
  const map = new Map<string, LedgerEntry[]>();
  for (const e of entries) {
    const month = e.entry_month.slice(0, 7);
    map.set(month, [...(map.get(month) ?? []), e]);
  }
  const ascending = [...map.keys()].sort();
  let running = 0;
  const groups = ascending.map((month) => {
    const list = [...(map.get(month) ?? [])].sort((a, b) => {
      const aIn = a.amount_cents > 0;
      const bIn = b.amount_cents > 0;
      if (aIn !== bIn) return aIn ? -1 : 1;
      // Inkomsten: grootste eerst. Uitgaven: grootste (meest negatieve) eerst.
      const diff = aIn ? b.amount_cents - a.amount_cents : a.amount_cents - b.amount_cents;
      return diff || a.created_at.localeCompare(b.created_at);
    });
    const totals = totalsOf(list);
    running += totals.net;
    return { month, entries: list, cumulative: running, ...totals };
  });
  return groups.reverse();
}

export type CategoryTotal = Totals & { category: Category };

/** Waaraan: totaal per categorie, grootste bedragen eerst. Lege categorieën vallen weg. */
export function totalsByCategory(entries: LedgerEntry[]): CategoryTotal[] {
  return CATEGORIES.map((category) => ({
    category,
    ...totalsOf(entries.filter((e) => e.category === category)),
  }))
    .filter((c) => c.count > 0)
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
}

/** "€ 1.640,95" met teken: "+€ 1.640,95" of "−€ 138,15". */
export function formatSignedEuro(cents: number): string {
  const abs = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" }).format(Math.abs(cents) / 100);
  if (cents > 0) return `+${abs}`;
  if (cents < 0) return `−${abs}`;
  return abs;
}

/** Datum "2026-11-15" → eerste van de maand "2026-11-01". */
export function monthOf(date: string): string {
  return `${date.slice(0, 7)}-01`;
}

/** "2026-11" → "november 2026". */
export function monthLabel(ym: string): string {
  const year = Number(ym.slice(0, 4));
  const month = Number(ym.slice(5, 7));
  return new Intl.DateTimeFormat("nl-BE", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1)),
  );
}

/** Eurocent → invoertekst met teken: -13815 → "-138,15". */
export function centsToSignedInput(cents: number): string {
  return `${cents < 0 ? "-" : ""}${(Math.abs(cents) / 100).toFixed(2).replace(".", ",")}`;
}

/** Eerste maand tot nu in gewone woorden: "sinds september 2026". */
export function sinceLabel(groups: MonthGroup[]): string | null {
  const first = groups.at(-1);
  return first ? `sinds ${monthLabel(first.month)}` : null;
}
