import { describe, expect, it } from "vitest";
import { opgeteld, perDag, perUur, perWeekdag, telUitkomsten } from "@/lib/trading/charts";
import { totalsByDay, type Trade } from "@/lib/trading/logic";

const trade = (trade_date: string, pnl_cents: number, entry: string | null = null, breakeven = false): Trade => ({
  id: trade_date + pnl_cents,
  trade_date,
  pnl_cents,
  breakeven,
  note: null,
  images: [],
  created_at: `${trade_date}T12:00:00Z`,
  auto: entry
    ? { account: null, instrument: "MNQ", direction: "long", contracts: 1, entry_time: entry, exit_time: null, duration_seconds: null, entry_price: null, exit_price: null, be_threshold_usd: null, in_window: null, forced_close: null, announced: null }
    : null,
});

const lijst = [
  trade("2026-12-22", -45075, "2026-12-22T14:35:00Z"),
  trade("2026-12-21", 100000, "2026-12-21T14:10:00Z"),
  trade("2026-12-22", 20000),
  trade("2026-12-22", 1000, null, true),
];

describe("tradinggrafieken", () => {
  it("zet dagen op volgorde en telt op", () => {
    const dagen = perDag(totalsByDay(lijst));
    expect(dagen.map((d) => d.value)).toEqual([100000, -24075]);
    expect(dagen[1].long).toContain("3 trades");
    expect(opgeteld(dagen).map((d) => d.value)).toEqual([100000, 75925]);
  });
  it("verdeelt over weekdagen, weekend alleen met trades", () => {
    expect(perWeekdag(lijst).map((d) => [d.label, d.value])).toEqual([["ma", 100000], ["di", -24075], ["wo", 0], ["do", 0], ["vr", 0]]);
    expect(perWeekdag([trade("2026-12-20", 500)]).at(-1)).toMatchObject({ label: "zo", value: 500 });
  });
  it("gebruikt de Brusselse tijd voor het instapuur, winter en zomer", () => {
    expect(perUur(lijst)).toMatchObject([{ label: "15u", value: 54925 }]);
    expect(perUur([trade("2026-07-01", 100, "2026-07-01T13:59:00Z")])[0].label).toBe("15u");
    expect(perUur([trade("2026-07-01", 100)])).toEqual([]);
  });
  it("telt TP, BE en SL", () => {
    expect(telUitkomsten(lijst)).toEqual({ tp: 2, be: 1, sl: 1 });
  });
});
