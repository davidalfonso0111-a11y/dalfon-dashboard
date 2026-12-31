/** Boekhouding: pure rekenregels, los van de database (testbaar). Bedragen in eurocent. */

export const CATEGORIES = [
  "payout",
  "clipping_payout",
  "project_income",
  "ai_income",
  "salary",
  "account",
  "tools",
  "advice",
  "food",
  "transport",
  "office",
  "housing",
  "leisure",
  "other",
  "capital_in",
  "capital_out",
  "investment",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  payout: "Payouts (trading)",
  clipping_payout: "Uitbetaling AI Clipper",
  project_income: "Projectinkomsten",
  ai_income: "AI-inkomsten",
  salary: "Loon",
  account: "Accounts en challenges",
  tools: "Software en tools",
  advice: "Advies en boekhouding",
  food: "Eten en boodschappen",
  transport: "Vervoer",
  office: "Kantoor en materiaal",
  housing: "Wonen en vaste kosten",
  leisure: "Vrije tijd",
  other: "Overig",
  capital_in: "Eigen geld ingebracht",
  capital_out: "Privé opgenomen",
  investment: "Investering",
};

/** Categorieën die een inkomst zijn. Elke bron heeft zijn eigen naam: "Payouts" is alleen trading. */
export const INCOME_CATEGORIES = ["payout", "clipping_payout", "project_income", "ai_income", "salary"] as const;

/** Eigen geld en investeringen: staan in de boekhouding, maar tellen niet mee als inkomst of uitgave. */
export const CAPITAL_CATEGORIES = ["capital_in", "capital_out", "investment"] as const;
export function countsInResult(category: Category | undefined): boolean {
  return !(CAPITAL_CATEGORIES as readonly string[]).includes(category ?? "");
}

/** Bron: waar het geld vandaan komt (of waarvoor het uitgegeven werd). */
export const SOURCES = ["trading", "ai", "clipping", "projects", "other", "work"] as const;
export type Source = (typeof SOURCES)[number];

export const SOURCE_LABEL: Record<Source, string> = {
  trading: "Trading",
  ai: "AI",
  clipping: "Clipping",
  projects: "Projecten",
  other: "Andere",
  work: "Werk",
};

/** De inkomsten-categorie die bij een bron hoort (null = geen eigen soort, bv. "Andere"). */
export function incomeCategoryFor(source: Source): Category | null {
  if (source === "trading") return "payout";
  if (source === "clipping") return "clipping_payout";
  if (source === "projects") return "project_income";
  if (source === "ai") return "ai_income";
  if (source === "work") return "salary";
  return null;
}

/**
 * Houdt de namen zuiver: kies je een inkomsten-categorie, dan volgt die de bron
 * (een inkomst van Projecten heet nooit "Payouts"). Uitgaven en andere categorieën blijven zoals gekozen.
 */
export function normalizeCategory(category: Category, source: Source, amountCents: number): Category {
  const isIncomeCategory = (INCOME_CATEGORIES as readonly string[]).includes(category);
  if (!isIncomeCategory) return category;
  if (amountCents < 0) return "other";
  return incomeCategoryFor(source) ?? "other";
}

export const PAID_WITH = ["wise", "ing", "cash"] as const;
export type PaidWith = (typeof PAID_WITH)[number];
export const PAID_LABEL: Record<PaidWith, string> = { wise: "Wise", ing: "ING", cash: "Cash" };

/** Negatief = uitgave, positief = inkomst. */
export type LedgerEntry = {
  id: string;
  entry_month: string; // YYYY-MM-01
  entry_date: string; // YYYY-MM-DD
  amount_cents: number;
  category: Category;
  source: Source;
  project_id: string | null;
  /** Naam van het project bij het boeken; blijft staan als het project verwijderd is. */
  project_name?: string | null;
  /** Klant of project bij inkomsten. */
  client?: string | null;
  /** Waarmee betaald: wise, ing of cash. */
  paid_with?: PaidWith | null;
  /** De bankbetaling die bij deze regel hoort, bv. "wise:123". */
  bank_ref?: string | null;
  /** Bij een propfirm-payout: het bedrag in dollarcent zoals uitbetaald. */
  amount_usd_cents?: number | null;
  description: string;
  created_at: string;
};

export type Totals = { income: number; expenses: number; net: number; count: number };

export function totalsOf(entries: (Pick<LedgerEntry, "amount_cents"> & { category?: Category })[]): Totals {
  let income = 0;
  let expenses = 0;
  for (const e of entries) {
    if (!countsInResult(e.category)) continue;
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
