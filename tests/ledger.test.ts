import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  centsToSignedInput,
  formatSignedEuro,
  groupByMonth,
  sinceLabel,
  totalsByCategory,
  totalsOf,
  type Category,
  type LedgerEntry,
} from "@/lib/ledger/logic";
import { ledgerFields, parseSignedAmount } from "@/lib/ledger/schema";
import { FEATURES, canOpen, routeNeed } from "@/lib/auth-rules";

let n = 0;
const e = (month: string, cents: number, category: Category, description: string): LedgerEntry => ({
  id: `id-${n++}`,
  entry_month: `${month}-01`,
  entry_date: `${month}-15`,
  amount_cents: cents,
  category,
  source: "trading",
  project_id: null,
  description,
  created_at: `2026-11-15T10:00:${String(n).padStart(2, "0")}Z`,
});

// De echte cijfers van september t/m november 2026 (zonder de doorgestreepte regel).
const DATA = [
  e("2026-09", -13815, "account", "Topstep 100k"),
  e("2026-09", -43188, "account", "Tradeify 5× 50k"),
  e("2026-09", -5306, "tools", "Tradesyncer"),
  e("2026-09", -18236, "account", "FTMO Futures 100k"),
  e("2026-09", 164095, "payout", "Payout Topstep 100k"),
  e("2026-10", -5306, "tools", "Tradesyncer"),
  e("2026-10", 481376, "payout", "Payout FTMO 100k"),
  e("2026-11", -14726, "account", "Tradeify 300k"),
  e("2026-11", -18700, "account", "FTMO 100k"),
  e("2026-11", -22650, "advice", "Fiscalist (453 gedeeld door 2)"),
];

describe("boekhouding: totalen", () => {
  it("rekent het totaal sinds de start uit", () => {
    expect(totalsOf(DATA)).toEqual({ income: 645471, expenses: -141927, net: 503544, count: 10 });
  });

  it("geeft per maand het saldo en het lopende totaal, nieuwste maand eerst", () => {
    const months = groupByMonth(DATA);
    expect(months.map((m) => [m.month, m.net, m.cumulative])).toEqual([
      ["2026-11", -56076, 503544],
      ["2026-10", 476070, 559620],
      ["2026-09", 83550, 83550],
    ]);
    // September = 835,50 zoals in Axels eigen berekening.
    expect(months[2].net).toBe(83550);
    // Binnen een maand: inkomsten eerst, dan de grootste uitgave.
    expect(months[2].entries.map((x) => x.amount_cents)).toEqual([164095, -43188, -18236, -13815, -5306]);
    expect(sinceLabel(months)).toBe("sinds september 2026");
    expect(sinceLabel([])).toBeNull();
  });

  it("toont waaraan het geld ging, grootste bedrag eerst", () => {
    const cats = totalsByCategory(DATA);
    expect(cats.map((c) => [c.category, c.net, c.count])).toEqual([
      ["payout", 645471, 2],
      ["account", -108665, 5],
      ["advice", -22650, 1],
      ["tools", -10612, 2],
    ]);
  });
});

describe("boekhouding: bedragen", () => {
  it("leest bedragen met teken: min = uitgave, zonder = inkomst", () => {
    expect(parseSignedAmount("-138,15")).toBe(-13815);
    expect(parseSignedAmount("+1640,95")).toBe(164095);
    expect(parseSignedAmount("53.06")).toBe(5306);
    expect(parseSignedAmount("-53.06")).toBe(-5306);
    expect(parseSignedAmount("€ -226,5")).toBe(-22650);
    expect(parseSignedAmount("−187")).toBe(-18700);
    expect(parseSignedAmount("0")).toBe("invalid");
    expect(parseSignedAmount("1.640,95")).toBe("invalid");
    expect(parseSignedAmount("12,345")).toBe("invalid");
    expect(parseSignedAmount("abc")).toBe("invalid");
    expect(parseSignedAmount("99999999")).toBe("invalid");
  });

  it("toont bedragen met teken en zet ze terug in een invoerveld", () => {
    expect(formatSignedEuro(164095)).toMatch(/^\+€\s?1\.640,95$/);
    expect(formatSignedEuro(-13815)).toMatch(/^−€\s?138,15$/);
    expect(centsToSignedInput(-22650)).toBe("-226,50");
    expect(centsToSignedInput(481376)).toBe("4813,76");
    expect(parseSignedAmount(centsToSignedInput(-22650))).toBe(-22650);
  });

  it("valideert een volledige regel", () => {
    const ok = ledgerFields.parse({ date: "2026-09-14", amount: "-138,15", category: "account", source: "clipping", projectId: "", description: " Topstep 100k " });
    expect(ok).toEqual({ date: "2026-09-14", amount: -13815, category: "account", source: "clipping", projectId: null, description: "Topstep 100k", client: null, paidWith: null, bankRef: null });
    const bad = (x: object) =>
      ledgerFields.safeParse({ date: "2026-09-01", amount: "-1", category: "account", source: "trading", projectId: "", description: "x", ...x }).success;
    expect(bad({})).toBe(true);
    expect(bad({ date: "2026-13-01" })).toBe(false);
    expect(bad({ date: "2026-02-30" })).toBe(false);
    expect(bad({ date: "2026-09" })).toBe(false);
    expect(bad({ projectId: "niet-een-id" })).toBe(false);
    expect(bad({ projectId: "6f1c1b7e-2d4a-4c1e-9f3a-1b2c3d4e5f60" })).toBe(true);
    expect(bad({ category: "loon" })).toBe(false);
    expect(bad({ source: "loterij" })).toBe(false);
    expect(bad({ description: "  " })).toBe(false);
    expect(bad({ amount: "" })).toBe(false);
  });
});

describe("boekhouding: toegang", () => {
  it("is een eigen functie die de superadmin per gebruiker aanzet", () => {
    expect(FEATURES).toContain("accounting");
    expect(routeNeed("/boekhouding")).toBe("accounting");
    expect(canOpen({ isAdmin: true, features: [] }, "/boekhouding")).toBe(true);
    // Een gebruiker met alle andere functies, maar zonder Boekhouding, komt er niet in.
    expect(
      canOpen({ isAdmin: false, features: ["tasks", "ideas", "projects", "payments", "trading"] }, "/boekhouding"),
    ).toBe(false);
    expect(canOpen({ isAdmin: false, features: ["accounting"] }, "/boekhouding")).toBe(true);
  });

  it("de database laat de functie toe en scheidt de gegevens per gebruiker", () => {
    const sql = readFileSync(join(__dirname, "../supabase/migrations/20261115010000_ledger.sql"), "utf8");
    expect(sql).toMatch(/'trading', 'accounting'\]::text\[\]/);
    expect(sql).toMatch(/alter table public\.ledger_entries force row level security/);
    for (const op of ["select", "insert", "update", "delete"]) {
      expect(sql).toMatch(new RegExp(`ledger_entries_${op}_own[\\s\\S]{0,160}auth\\.uid\\(\\)`));
    }
  });
});
