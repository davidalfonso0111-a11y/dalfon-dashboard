/** Pure rekenregels voor de tradinggrafieken. Bedragen zijn USD-cent. */
import { outcomeOf, type DayTotal, type OutcomeCount, type Trade } from "./logic";

export type Punt = { label: string; long: string; value: number };

const dag = new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", timeZone: "UTC" });
const WEEKDAG = [
  ["ma", "Maandag"],
  ["di", "Dinsdag"],
  ["wo", "Woensdag"],
  ["do", "Donderdag"],
  ["vr", "Vrijdag"],
  ["za", "Zaterdag"],
  ["zo", "Zondag"],
] as const;

const trades = (n: number) => `${n} ${n === 1 ? "trade" : "trades"}`;

/** Resultaat per dag met trades, in volgorde. */
export function perDag(totals: Map<string, DayTotal>): Punt[] {
  return [...totals.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([d, t]) => {
      const label = dag.format(new Date(`${d}T00:00:00Z`));
      return { label, long: `${label}, ${trades(t.count)}`, value: t.sum };
    });
}

/** Dezelfde dagen, maar opgeteld: je totaal tot en met die dag. */
export function opgeteld(punten: Punt[]): Punt[] {
  let som = 0;
  return punten.map((p) => ({ label: p.label, long: `Totaal t/m ${p.label}`, value: (som += p.value) }));
}

/** Resultaat per weekdag. Zaterdag en zondag alleen als er getraded is. */
export function perWeekdag(lijst: Trade[]): Punt[] {
  const som = WEEKDAG.map(() => ({ v: 0, n: 0 }));
  for (const t of lijst) {
    const i = (new Date(`${t.trade_date}T00:00:00Z`).getUTCDay() + 6) % 7;
    som[i].v += t.pnl_cents;
    som[i].n++;
  }
  return WEEKDAG.map(([label, voluit], i) => ({ label, long: `${voluit}, ${trades(som[i].n)}`, value: som[i].v, n: som[i].n }))
    .filter((p, i) => i < 5 || p.n > 0)
    .map(({ label, long, value }) => ({ label, long, value }));
}

/** Resultaat per uur van instap (Brusselse tijd). Alleen trades met een instaptijd. */
export function perUur(lijst: Trade[]): Punt[] {
  const fmt = new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Brussels" });
  const map = new Map<string, { v: number; n: number }>();
  for (const t of lijst) {
    if (!t.auto?.entry_time) continue;
    const uur = fmt.format(new Date(t.auto.entry_time)).replace(/\D/g, "").padStart(2, "0");
    const nu = map.get(uur) ?? { v: 0, n: 0 };
    map.set(uur, { v: nu.v + t.pnl_cents, n: nu.n + 1 });
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([uur, x]) => ({ label: `${uur}u`, long: `Instap tussen ${uur} en ${String((Number(uur) + 1) % 24).padStart(2, "0")} uur, ${trades(x.n)}`, value: x.v }));
}

/** Hoeveel trades eindigden als TP, BE en SL. */
export function telUitkomsten(lijst: Trade[]): OutcomeCount {
  const n: OutcomeCount = { tp: 0, sl: 0, be: 0 };
  for (const t of lijst) n[outcomeOf(t.pnl_cents, t.breakeven)]++;
  return n;
}
