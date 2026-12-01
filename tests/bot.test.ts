import { describe, expect, it } from "vitest";
import { weekdayNl, isTopic, mondayOf, parseRange, periodRange, summarizeTrades, trimText } from "@/lib/bot/logic";

describe("bot: periodes", () => {
  // 2026-10-27 is een dinsdag.
  it("berekent weken, maanden en dagen", () => {
    expect(mondayOf("2026-10-27")).toBe("2026-10-26");
    expect(mondayOf("2026-11-01")).toBe("2026-10-26"); // zondag
    expect(periodRange("this_week", "2026-10-27")).toEqual({ from: "2026-10-26", to: "2026-11-01" });
    expect(periodRange("last_week", "2026-10-27")).toEqual({ from: "2026-10-19", to: "2026-10-25" });
    expect(periodRange("last_7_days", "2026-10-27")).toEqual({ from: "2026-10-21", to: "2026-10-27" });
    expect(periodRange("this_month", "2026-02-10")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(periodRange("last_month", "2026-10-27")).toEqual({ from: "2026-09-01", to: "2026-09-30" });
    expect(periodRange("last_month", "2026-01-15")).toEqual({ from: "2025-12-01", to: "2025-12-31" });
    expect(periodRange("yesterday", "2026-03-01")).toEqual({ from: "2026-02-28", to: "2026-02-28" });
  });

  it("from/to hebben voorrang en worden gecontroleerd", () => {
    const t = "2026-10-27";
    expect(parseRange({}, t)).toEqual({ ok: true, from: "2026-10-21", to: "2026-10-27" });
    expect(parseRange({ period: "last_week" }, t)).toEqual({ ok: true, from: "2026-10-19", to: "2026-10-25" });
    expect(parseRange({ from: "2026-10-01", to: "2026-10-05", period: "last_week" }, t)).toEqual({
      ok: true, from: "2026-10-01", to: "2026-10-05",
    });
    expect(parseRange({ from: "2026-10-05" }, t)).toEqual({ ok: true, from: "2026-10-05", to: "2026-10-05" });
    expect(parseRange({ from: "2026-02-31", to: "2026-03-01" }, t).ok).toBe(false);
    expect(parseRange({ from: "2026-10-05", to: "2026-10-01" }, t).ok).toBe(false);
    expect(parseRange({ from: "2024-01-01", to: "2026-10-01" }, t).ok).toBe(false);
    expect(parseRange({ period: "vorige-eeuw" }, t).ok).toBe(false);
  });
});

describe("bot: trading samenvatten", () => {
  it("groepeert per dag en telt groene en rode dagen", () => {
    const r = summarizeTrades([
      { trade_date: "2026-10-20", pnl_cents: 12050, note: "breakout" },
      { trade_date: "2026-10-20", pnl_cents: -2050, note: null },
      { trade_date: "2026-10-21", pnl_cents: -4500, note: "  te vroeg in  " },
    ]);
    expect(r.summary).toMatchObject({ trades: 3, trading_days: 2, total_usd: 55, green_days: 1, red_days: 1 });
    expect(r.summary.best_day).toEqual({ date: "2026-10-20", total_usd: 100 });
    expect(r.summary.worst_day).toEqual({ date: "2026-10-21", total_usd: -45 });
    expect(r.days[1].trades[0].note).toBe("te vroeg in");
  });

  it("werkt zonder trades", () => {
    const r = summarizeTrades([]);
    expect(r.summary).toMatchObject({ trades: 0, total_usd: 0, best_day: null });
  });
});

describe("bot: weekdagen", () => {
  it("geeft de juiste Nederlandse weekdag", () => {
    expect(weekdayNl("2026-10-27")).toBe("dinsdag");
    expect(weekdayNl("2026-10-21")).toBe("woensdag");
    expect(weekdayNl("2026-10-23")).toBe("vrijdag");
    expect(weekdayNl("2026-11-01")).toBe("zondag");
  });
  it("zet de weekdag bij elke handelsdag", () => {
    const r = summarizeTrades([{ trade_date: "2026-10-21", pnl_cents: 100, note: null }]);
    expect(r.days[0].weekday).toBe("woensdag");
  });
});

describe("bot: kleine regels", () => {
  it("kent alleen vaste onderwerpen", () => {
    expect(isTopic("trading")).toBe(true);
    expect(isTopic("../etc/passwd")).toBe(false);
    expect(isTopic("certificaten")).toBe(false);
  });
  it("kapt lange tekst af", () => {
    expect(trimText("abc", 10)).toBe("abc");
    expect(trimText("abcdef", 3)).toBe("abc…");
    expect(trimText("   ", 3)).toBeNull();
    expect(trimText(5, 3)).toBeNull();
  });
});
