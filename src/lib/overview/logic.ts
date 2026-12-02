/** Overzicht: pure rekenregels voor de startpagina (testbaar). Bedragen in eurocent. */
import { addDays } from "@/lib/dates";
import { SOURCES, type LedgerEntry, type Source } from "@/lib/ledger/logic";

export type DayValue = { date: string; value: number };

/** Netto per dag, de laatste `days` dagen tot en met vandaag (ook lege dagen). */
export function dailyNet(entries: Pick<LedgerEntry, "entry_date" | "amount_cents">[], today: string, days = 30): DayValue[] {
  const totals = new Map<string, number>();
  for (const e of entries) totals.set(e.entry_date, (totals.get(e.entry_date) ?? 0) + e.amount_cents);
  const out: DayValue[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    out.push({ date, value: totals.get(date) ?? 0 });
  }
  return out;
}

export type PeriodTotals = { income: number; expenses: number; net: number };

/** Inkomsten, uitgaven en netto tussen twee datums (inclusief). */
export function periodTotals(entries: Pick<LedgerEntry, "entry_date" | "amount_cents">[], from: string, to: string): PeriodTotals {
  let income = 0;
  let expenses = 0;
  for (const e of entries) {
    if (e.entry_date < from || e.entry_date > to) continue;
    if (e.amount_cents > 0) income += e.amount_cents;
    else expenses += e.amount_cents;
  }
  return { income, expenses, net: income + expenses };
}

/** Inkomsten (alleen positief) per bron tussen twee datums, in vaste volgorde. */
export function incomeBySource(entries: LedgerEntry[], from: string, to: string): { source: Source; income: number }[] {
  return SOURCES.map((source) => ({
    source,
    income: entries
      .filter((e) => e.source === source && e.amount_cents > 0 && e.entry_date >= from && e.entry_date <= to)
      .reduce((s, e) => s + e.amount_cents, 0),
  }));
}

/** Verschil met dezelfde periode vorige maand, in procent (null als er toen niets was). */
export function changePct(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return Math.round(((current - previous) / Math.abs(previous)) * 100);
}

/** "Goedemorgen", "Goedemiddag" of "Goedenavond" volgens het uur (Belgische tijd). */
export function greeting(hour: number): string {
  if (hour < 5) return "Goedenacht";
  if (hour < 12) return "Goedemorgen";
  if (hour < 18) return "Goedemiddag";
  return "Goedenavond";
}

export type ProjectIncome = { id: string; name: string; income: number; count: number };

/** Inkomsten per project tussen twee datums (alleen regels die aan een project gekoppeld zijn), grootste eerst. */
export function incomeByProject(
  entries: (Pick<LedgerEntry, "entry_date" | "amount_cents" | "project_id"> & { project_name?: string | null })[],
  projects: { id: string; name: string }[],
  from: string,
  to: string,
): ProjectIncome[] {
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const map = new Map<string, ProjectIncome>();
  for (const e of entries) {
    if (!e.project_id || e.amount_cents <= 0 || e.entry_date < from || e.entry_date > to) continue;
    const current = map.get(e.project_id) ?? { id: e.project_id, name: names.get(e.project_id) ?? e.project_name ?? "Verwijderd project", income: 0, count: 0 };
    current.income += e.amount_cents;
    current.count += 1;
    map.set(e.project_id, current);
  }
  return [...map.values()].sort((a, b) => b.income - a.income);
}
