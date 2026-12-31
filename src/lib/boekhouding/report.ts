/** Kwartaalbestand: één opbouw (secties met tabellen) voor zowel de pdf als Excel. Puur en testbaar. */
import { CATEGORY_LABEL, PAID_LABEL, countsInResult, monthLabel } from "@/lib/ledger/logic";
import { formatBtc } from "@/lib/finance/logic";
import { badgeOf, lineGroup, openDebts, receivedByMonth, type Debt, type Line, type Receipt } from "./logic";

export type Cell = string | number;
export type Section = { title: string; sheet: string; head: string[]; rows: Cell[][]; total?: Cell[]; note?: string };
export type Report = { title: string; period: string; from: string; to: string; sections: Section[] };

export type BtcFlow = { date: string; deltaSats: number; eurCents: number | null };
export type BtcData = { nowSats: number | null; flows: BtcFlow[] };

/** "2026-Q4" → eerste en laatste dag en de drie maanden. */
export function parseQuarter(value: string): { year: number; q: number; from: string; to: string; months: string[] } | null {
  const m = /^(20\d{2})-Q([1-4])$/.exec(value);
  if (!m) return null;
  const year = Number(m[1]);
  const q = Number(m[2]);
  const months = [0, 1, 2].map((i) => `${year}-${String((q - 1) * 3 + 1 + i).padStart(2, "0")}`);
  const to = new Date(Date.UTC(year, q * 3, 0)).toISOString().slice(0, 10);
  return { year, q, from: `${months[0]}-01`, to, months };
}

export function quarterOf(iso: string): string {
  return `${iso.slice(0, 4)}-Q${Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1}`;
}

export function previousQuarter(quarter: string): string {
  const p = parseQuarter(quarter);
  if (!p) return quarter;
  return p.q === 1 ? `${p.year - 1}-Q4` : `${p.year}-Q${p.q - 1}`;
}

/** Bedragen als getal in euro (Excel kan ermee rekenen; de pdf zet ze netjes). */
const euro = (cents: number) => cents / 100;

export function buildReport(quarter: string, data: { lines: Line[]; receipts: Receipt[]; debts: Debt[]; btc: BtcData; today: string }): Report | null {
  const p = parseQuarter(quarter);
  if (!p) return null;
  const inQuarter = (d: string) => d >= p.from && d <= p.to;
  const lines = data.lines.filter((l) => inQuarter(l.date)).sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
  const result = lines.filter((l) => countsInResult(l.category));
  const monthHead = p.months.map((m) => monthLabel(m));
  const perMonth = (list: Line[]) => p.months.map((m) => list.reduce((n, l) => n + (l.date.slice(0, 7) === m ? l.cents : 0), 0));
  const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

  const inc = perMonth(result.filter((l) => l.cents > 0));
  const exp = perMonth(result.filter((l) => l.cents < 0)).map((v) => Math.abs(v));
  const net = inc.map((v, i) => v - exp[i]);
  const received = receivedByMonth(result, p.months);

  const byCategory = new Map<string, number>();
  for (const l of result) if (l.cents < 0) byCategory.set(CATEGORY_LABEL[l.category], (byCategory.get(CATEGORY_LABEL[l.category]) ?? 0) - l.cents);

  const capital = (["capital_in", "capital_out", "investment"] as const).map((c) => [
    CATEGORY_LABEL[c],
    euro(Math.abs(sum(lines.filter((l) => l.category === c).map((l) => l.cents)))),
  ]);

  const after = data.btc.flows.filter((f) => f.date > p.to);
  const during = data.btc.flows.filter((f) => inQuarter(f.date));
  const end = data.btc.nowSats === null ? null : data.btc.nowSats - sum(after.map((f) => f.deltaSats));
  const start = end === null ? null : end - sum(during.map((f) => f.deltaSats));
  const flowRow = (label: string, list: BtcFlow[]): Cell[] => {
    const eur = list.every((f) => f.eurCents !== null) ? euro(Math.abs(sum(list.map((f) => f.eurCents as number)))) : "koers onbekend";
    return [label, formatBtc(Math.abs(sum(list.map((f) => f.deltaSats)))), eur];
  };

  const missing = lines.filter((l) => badgeOf(l) === "missing");
  const receiptIn = data.receipts.filter((r) => r.status === "booked" && inQuarter(r.receipt_date));
  const debts = openDebts(data.debts, data.today);

  const sections: Section[] = [
    {
      title: "Samenvatting",
      sheet: "Samenvatting",
      head: ["", ...monthHead, "Kwartaal"],
      rows: [
        ["Inkomsten", ...inc.map(euro), euro(sum(inc))],
        ["Uitgaven", ...exp.map(euro), euro(sum(exp))],
      ],
      total: ["Resultaat", ...net.map(euro), euro(sum(net))],
    },
    {
      title: "Inkomsten per bron en klant",
      sheet: "Inkomsten",
      head: ["Bron", ...monthHead, "Kwartaal"],
      rows: received.rows.map((r) => [r.sub ? `   ${r.label}` : r.label, ...r.values.map(euro), euro(r.total)]),
      total: ["Totaal", ...received.totals.map(euro), euro(sum(received.totals))],
    },
    {
      title: "Uitgaven per categorie",
      sheet: "Uitgaven",
      head: ["Categorie", "Bedrag (€)"],
      rows: [...byCategory].sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, euro(v)]),
      total: ["Totaal", euro(sum([...byCategory.values()]))],
    },
    { title: "Eigen geld en investeringen", sheet: "Eigen geld", head: ["Soort", "Bedrag (€)"], rows: capital, note: "Telt niet mee in het resultaat." },
    {
      title: "Bitcoin",
      sheet: "Bitcoin",
      head: ["Beweging", "BTC", "€ op die dag"],
      rows: [
        ...(start === null ? [] : [["Stand bij de start", formatBtc(start), ""]]),
        flowRow("Binnengekomen", during.filter((f) => f.deltaSats > 0)),
        flowRow("Uitgegaan", during.filter((f) => f.deltaSats < 0)),
        ...(end === null ? [] : [["Stand op het einde", formatBtc(end), ""]]),
      ],
    },
    {
      title: "Openstaande schulden (stand vandaag)",
      sheet: "Schulden",
      head: ["Schuld", "Deadline", "Nog te betalen (€)"],
      rows: debts.map((d) => [d.name, d.due ?? "geen", euro(d.restCents)]),
      total: ["Totaal", "", euro(sum(debts.map((d) => d.restCents)))],
    },
    {
      title: "Alle regels",
      sheet: "Regels",
      head: ["Datum", "Omschrijving", "Bron of categorie", "Betaald met", "Bon", "Bedrag (€)"],
      rows: lines.map((l) => [l.date, l.title, lineGroup(l), l.paid ? PAID_LABEL[l.paid] : "", l.receipt ? "ja" : "", euro(l.cents)]),
      note: `${receiptIn.length} ${receiptIn.length === 1 ? "bon" : "bonnen"}, samen € ${(sum(receiptIn.map((r) => r.vat_cents ?? 0)) / 100).toFixed(2).replace(".", ",")} btw volgens de bonnen.`,
    },
    {
      title: "Uitgaven zonder bon",
      sheet: "Zonder bon",
      head: ["Datum", "Omschrijving", "Bedrag (€)"],
      rows: missing.map((l) => [l.date, l.title, euro(-l.cents)]),
    },
  ];
  return { title: `Kwartaaloverzicht Q${p.q} ${p.year}`, period: `${p.from} tot ${p.to}`, from: p.from, to: p.to, sections };
}
