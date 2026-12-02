import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  formatBtc,
  holdingValueCents,
  monthsBySource,
  netWorth,
  parseBtcAmount,
  satsToInput,
  totalsBySource,
  type Holding,
} from "@/lib/finance/logic";
import { holdingFields, parseBalance } from "@/lib/finance/schema";
import { parseBtcPrice } from "@/lib/finance/rules";
import type { LedgerEntry, Source } from "@/lib/ledger/logic";
import { canOpen, routeNeed } from "@/lib/auth-rules";
import { changePct, dailyNet, greeting, incomeBySource, periodTotals } from "@/lib/overview/logic";

const h = (kind: Holding["kind"], cents: number | null, sats: number | null): Holding => ({
  id: `${kind}-${cents}-${sats}`,
  kind,
  name: kind,
  amount_cents: cents,
  amount_sats: sats,
  updated_at: "2026-12-01T10:00:00Z",
});

let n = 0;
const e = (month: string, cents: number, source: Source): LedgerEntry => ({
  id: `id-${n++}`,
  entry_month: `${month}-01`,
  entry_date: `${month}-10`,
  amount_cents: cents,
  category: cents > 0 ? "payout" : "other",
  source,
  project_id: null,
  description: "x",
  created_at: "2026-12-01T10:00:00Z",
});

describe("financiën: bitcoin", () => {
  it("leest hoeveelheden in BTC als satoshi", () => {
    expect(parseBtcAmount("0,0523")).toBe(5_230_000);
    expect(parseBtcAmount("1")).toBe(100_000_000);
    expect(parseBtcAmount("0.00000001")).toBe(1);
    expect(parseBtcAmount(" 2,5 BTC")).toBe(250_000_000);
    expect(parseBtcAmount("-1")).toBe("invalid");
    expect(parseBtcAmount("0,000000001")).toBe("invalid");
    expect(parseBtcAmount("abc")).toBe("invalid");
  });

  it("toont en bewerkt BTC leesbaar", () => {
    expect(formatBtc(5_230_000)).toBe("0,0523 BTC");
    expect(satsToInput(5_230_000)).toBe("0,0523");
    expect(satsToInput(100_000_000)).toBe("1");
  });

  it("controleert het antwoord van CoinGecko", () => {
    expect(parseBtcPrice({ bitcoin: { eur: 85000.5 } })).toBe(85000.5);
    expect(parseBtcPrice({ bitcoin: { eur: -1 } })).toBeNull();
    expect(parseBtcPrice({ bitcoin: { usd: 90000 } })).toBeNull();
    expect(parseBtcPrice({ bitcoin: { eur: 5 } })).toBeNull();
    expect(parseBtcPrice("<html>")).toBeNull();
  });
});

describe("financiën: vermogen", () => {
  const list = [h("bank", 125050, null), h("other", -5000, null), h("btc", null, 50_000_000)];

  it("telt rekeningen en BTC tegen de koers op", () => {
    expect(netWorth(list, 80000)).toEqual({
      cashCents: 120050,
      savingsCents: 0,
      ledgerCents: 0,
      ledgerCounted: true,
      wiseCents: null,
      btcSats: 50_000_000,
      btcCents: 4_000_000,
      totalCents: 4_120_050,
    });
    expect(holdingValueCents(list[2], 80000)).toBe(4_000_000);
  });

  it("houdt spaarrekeningen apart en telt ze mee in het totaal", () => {
    const w = netWorth([...list, h("savings", 1_000_000, null)], 80000);
    expect(w.savingsCents).toBe(1_000_000);
    expect(w.cashCents).toBe(120050);
    expect(w.totalCents).toBe(5_120_050);
    expect(holdingFields.parse({ kind: "savings", name: "Spaarboek", amount: "1.000,50" })).toMatchObject({
      kind: "savings",
      amount_cents: 100050,
      amount_sats: null,
    });
  });

  it("telt de netto boekhouding (inkomsten en uitgaven) mee in het totaal", () => {
    expect(netWorth([], null, 406772).totalCents).toBe(406772);
    expect(netWorth(list, 80000, -10000)).toMatchObject({ ledgerCents: -10000, totalCents: 4_110_050 });
    expect(netWorth(list, null, 5000).totalCents).toBeNull();
  });

  it("met Wise live: saldo telt mee, boekhouding niet dubbel", () => {
    const w = netWorth(list, 80000, 999_999, { cashCents: 300_000, savingsCents: 50_000 });
    expect(w).toMatchObject({
      cashCents: 420050,
      savingsCents: 50_000,
      wiseCents: 350_000,
      ledgerCents: 999_999,
      ledgerCounted: false,
      totalCents: 4_470_050,
    });
  });

  it("zegt eerlijk 'onbekend' als de koers ontbreekt, in plaats van nul", () => {
    expect(netWorth(list, null).totalCents).toBeNull();
    expect(holdingValueCents(list[2], null)).toBeNull();
    // Zonder BTC maakt een ontbrekende koers niets uit.
    expect(netWorth([list[0]], null).totalCents).toBe(125050);
  });

  it("valideert een bezit volgens de soort", () => {
    expect(holdingFields.parse({ kind: "btc", name: " Ledger ", amount: "0,5" })).toEqual({
      kind: "btc",
      name: "Ledger",
      amount_sats: 50_000_000,
      amount_cents: null,
    });
    expect(holdingFields.parse({ kind: "bank", name: "Wise", amount: "12.345,67" })).toEqual({
      kind: "bank",
      name: "Wise",
      amount_cents: 1_234_567,
      amount_sats: null,
    });
    expect(holdingFields.safeParse({ kind: "btc", name: "x", amount: "-1" }).success).toBe(false);
    expect(holdingFields.safeParse({ kind: "bank", name: "", amount: "1" }).success).toBe(false);
    expect(holdingFields.safeParse({ kind: "aandelen", name: "x", amount: "1" }).success).toBe(false);
  });

  it("leest saldo's in euro, ook negatief en met duizendtallen", () => {
    expect(parseBalance("1250,50")).toBe(125050);
    expect(parseBalance("-50")).toBe(-5000);
    expect(parseBalance("1234.5")).toBe(123450);
    expect(parseBalance("€ 12.345,67")).toBe(1_234_567);
    expect(parseBalance("12,345")).toBe("invalid");
  });
});

describe("financiën: verdiensten per bron", () => {
  const data = [
    e("2026-11", 100000, "trading"),
    e("2026-11", -20000, "trading"),
    e("2026-12", 30000, "clipping"),
    e("2026-12", 15000, "ai"),
    e("2025-12", 50000, "projects"),
  ];

  it("telt per bron binnen een periode", () => {
    const dec = totalsBySource(data, "2026-12", "2026-12");
    expect(dec.find((s) => s.source === "clipping")?.net).toBe(30000);
    expect(dec.find((s) => s.source === "trading")?.net).toBe(0);
    const year = totalsBySource(data, "2026-01", "2026-12");
    expect(year.find((s) => s.source === "trading")).toMatchObject({ income: 100000, expenses: -20000, net: 80000 });
    expect(year.find((s) => s.source === "projects")?.net).toBe(0);
    expect(totalsBySource(data).find((s) => s.source === "projects")?.net).toBe(50000);
  });

  it("geeft de laatste 12 maanden, ook lege, over de jaargrens heen", () => {
    const months = monthsBySource(data, "2026-12", 12);
    expect(months).toHaveLength(12);
    expect(months[0].month).toBe("2026-01");
    expect(months.at(-1)).toMatchObject({ month: "2026-12", total: 45000 });
    expect(monthsBySource(data, "2026-02", 3).map((m) => m.month)).toEqual(["2025-12", "2026-01", "2026-02"]);
  });
});

describe("financiën: toegang en database", () => {
  it("valt onder de functie Boekhouding", () => {
    expect(routeNeed("/financien")).toBe("accounting");
    expect(canOpen({ isAdmin: false, features: ["trading"] }, "/financien")).toBe(false);
    expect(canOpen({ isAdmin: false, features: ["accounting"] }, "/financien")).toBe(true);
  });

  it("de migratie beschermt bezittingen met Row Level Security", () => {
    const sql = readFileSync(join(__dirname, "../supabase/migrations/20261201010000_financien.sql"), "utf8");
    expect(sql).toMatch(/alter table public\.holdings force row level security/);
    expect(sql).toMatch(/revoke all on public\.holdings from anon/);
    for (const op of ["select", "insert", "update", "delete"]) {
      expect(sql).toMatch(new RegExp(`holdings_${op}_own[\\s\\S]{0,160}auth\\.uid\\(\\)`));
    }
    expect(sql).toMatch(/source in \('trading', 'ai', 'clipping', 'projects', 'other'\)/);
  });
});


describe("overzicht: verdiend per dag en periode", () => {
  const rows = [
    { ...e("2026-12", 10000, "trading"), entry_date: "2026-12-02" },
    { ...e("2026-12", -2500, "ai"), entry_date: "2026-12-02" },
    { ...e("2026-12", 4000, "clipping"), entry_date: "2026-12-01" },
    { ...e("2026-11", 9000, "projects"), entry_date: "2026-11-15" },
  ];

  it("geeft netto per dag, ook voor lege dagen", () => {
    const days = dailyNet(rows, "2026-12-02", 3);
    expect(days).toEqual([
      { date: "2026-11-30", value: 0 },
      { date: "2026-12-01", value: 4000 },
      { date: "2026-12-02", value: 7500 },
    ]);
  });

  it("telt vandaag en deze maand", () => {
    expect(periodTotals(rows, "2026-12-02", "2026-12-02")).toEqual({ income: 10000, expenses: -2500, net: 7500 });
    expect(periodTotals(rows, "2026-12-01", "2026-12-31").net).toBe(11500);
    expect(incomeBySource(rows, "2026-12-01", "2026-12-31").map((s) => s.income)).toEqual([10000, 0, 4000, 0, 0]);
  });

  it("vergelijkt met vorige maand en groet volgens het uur", () => {
    expect(changePct(150, 100)).toBe(50);
    expect(changePct(50, 100)).toBe(-50);
    expect(changePct(50, 0)).toBeNull();
    expect(greeting(8)).toBe("Goedemorgen");
    expect(greeting(14)).toBe("Goedemiddag");
    expect(greeting(21)).toBe("Goedenavond");
  });
});
