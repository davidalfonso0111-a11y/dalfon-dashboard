import { describe, expect, it } from "vitest";
import {
  periodBuckets,
  periodEnd,
  periodHref,
  periodRange,
  parsePeriod,
  previousRange,
  sumByBucket,
} from "@/lib/period";
import { CATEGORY_LABEL, incomeCategoryFor, normalizeCategory } from "@/lib/ledger/logic";
import { ledgerFields } from "@/lib/ledger/schema";
import { parseBtcPrices, usdCentsToEur, usdToEurRate } from "@/lib/finance/rules";
import { firmOf, formatDollar, payoutDescription, payoutStats, tradingPayoutFields } from "@/lib/trading/payouts";
import { upcomingCost, type Payment } from "@/lib/payments/logic";
import { incomeByProject } from "@/lib/overview/logic";

const TODAY = "2026-12-02"; // woensdag

describe("periodefilter", () => {
  it("leest de periode uit de link, met een terugval", () => {
    expect(parsePeriod("week")).toBe("week");
    expect(parsePeriod("6m")).toBe("6m");
    expect(parsePeriod("onzin")).toBe("maand");
    expect(parsePeriod(undefined, "alles")).toBe("alles");
    expect(parsePeriod(["jaar", "dag"])).toBe("jaar");
  });

  it("geeft kalenderperiodes tot en met vandaag (week begint op maandag)", () => {
    expect(periodRange("dag", TODAY)).toEqual({ from: TODAY, to: TODAY });
    expect(periodRange("week", TODAY)).toEqual({ from: "2026-11-30", to: TODAY });
    expect(periodRange("week", "2026-11-29")).toEqual({ from: "2026-11-23", to: "2026-11-29" }); // zondag
    expect(periodRange("maand", TODAY)).toEqual({ from: "2026-12-01", to: TODAY });
    expect(periodRange("6m", TODAY)).toEqual({ from: "2026-07-01", to: TODAY });
    expect(periodRange("jaar", TODAY)).toEqual({ from: "2026-01-01", to: TODAY });
    expect(periodRange("6m", "2026-03-15").from).toBe("2025-10-01");
  });

  it("vergelijkt met een even lange periode ervoor", () => {
    expect(previousRange("dag", TODAY)).toEqual({ from: "2026-12-01", to: "2026-12-01" });
    expect(previousRange("maand", TODAY)).toEqual({ from: "2026-11-01", to: "2026-11-02" });
    expect(previousRange("maand", "2026-03-31")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(previousRange("jaar", TODAY)).toEqual({ from: "2025-01-01", to: "2025-12-02" });
    expect(previousRange("week", TODAY)).toEqual({ from: "2026-11-27", to: "2026-11-29" });
    expect(previousRange("alles", TODAY)).toBeNull();
  });

  it("kijkt vooruit tot het einde van de periode (voor betalingen)", () => {
    expect(periodEnd("week", TODAY)).toBe("2026-12-06");
    expect(periodEnd("maand", "2026-02-10")).toBe("2026-02-28");
    expect(periodEnd("6m", TODAY)).toBe("2027-05-31");
    expect(periodEnd("jaar", TODAY)).toBe("2026-12-31");
  });

  it("maakt staafjes per dag, maand of jaar", () => {
    expect(periodBuckets("week", TODAY)).toHaveLength(14);
    expect(periodBuckets("maand", TODAY).map((b) => b.key)).toEqual(["2026-12-01", "2026-12-02"]);
    const sixMonths = periodBuckets("6m", TODAY);
    expect(sixMonths.map((b) => b.key)).toEqual(["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
    expect(sixMonths.at(-1)).toMatchObject({ from: "2026-12-01", to: TODAY });
    expect(periodBuckets("jaar", TODAY)).toHaveLength(12);
    expect(periodBuckets("alles", TODAY, "2024-05-01").map((b) => b.key)).toEqual(["2024", "2025", "2026"]);
    const items = [
      { d: "2026-11-15", v: 100 },
      { d: "2026-12-01", v: 50 },
      { d: "2026-12-02", v: -20 },
    ];
    expect(sumByBucket(items, sixMonths, (i) => i.d, (i) => i.v).slice(-2)).toEqual([100, 30]);
  });

  it("houdt andere zoekparameters in de link en laat de standaardperiode weg", () => {
    expect(periodHref("/", "maand")).toBe("/");
    expect(periodHref("/", "week")).toBe("/?periode=week");
    expect(periodHref("/clipping", "alles", { platform: "tiktok" }, "alles")).toBe("/clipping?platform=tiktok");
    expect(periodHref("/clipping", "maand", { platform: "tiktok" }, "alles")).toBe("/clipping?platform=tiktok&periode=maand");
  });
});

describe("boekhouding: elke inkomst heeft de naam van zijn bron", () => {
  it("payouts zijn alleen voor trading", () => {
    expect(CATEGORY_LABEL.payout).toBe("Payouts (trading)");
    expect(incomeCategoryFor("trading")).toBe("payout");
    expect(incomeCategoryFor("clipping")).toBe("clipping_payout");
    expect(incomeCategoryFor("projects")).toBe("project_income");
    expect(incomeCategoryFor("other")).toBeNull();
  });

  it("zet een verkeerde inkomsten-categorie recht, en laat uitgaven met rust", () => {
    expect(normalizeCategory("payout", "projects", 5000)).toBe("project_income");
    expect(normalizeCategory("payout", "clipping", 5000)).toBe("clipping_payout");
    expect(normalizeCategory("project_income", "trading", 5000)).toBe("payout");
    expect(normalizeCategory("payout", "other", 5000)).toBe("other");
    expect(normalizeCategory("payout", "trading", -5000)).toBe("other");
    expect(normalizeCategory("account", "trading", -5000)).toBe("account");
    expect(normalizeCategory("tools", "projects", 100)).toBe("tools");
  });

  it("aanvaardt de nieuwe categorieën in het formulier", () => {
    const ok = ledgerFields.safeParse({
      date: "2026-12-01",
      amount: "250",
      category: "project_income",
      source: "projects",
      projectId: "",
      description: "Website klant",
    });
    expect(ok.success).toBe(true);
  });
});

describe("propfirm-payouts", () => {
  it("rekent dollars om met de koers uit de BTC-prijzen", () => {
    const prices = parseBtcPrices({ bitcoin: { eur: 80000, usd: 92000 } });
    expect(prices).toEqual({ eur: 80000, usd: 92000 });
    const rate = usdToEurRate(prices);
    expect(rate).toBeCloseTo(0.8696, 3);
    expect(usdCentsToEur(125000, rate!)).toBe(108696);
    expect(usdToEurRate(parseBtcPrices({ bitcoin: { eur: 80000 } }))).toBeNull();
    expect(usdToEurRate({ eur: 80000, usd: 1000 })).toBeNull(); // onzin-koers
  });

  it("valideert de invoer", () => {
    const ok = tradingPayoutFields.parse({ date: "2026-12-02", firm: " Topstep ", amountUsd: "1.250,00", amountEur: "", note: "" });
    expect(ok).toEqual({ date: "2026-12-02", firm: "Topstep", amountUsd: 125000, amountEur: null, note: "" });
    expect(tradingPayoutFields.parse({ date: "2026-12-02", firm: "FTMO", amountUsd: "980", amountEur: "901,50", note: "x" }).amountEur).toBe(90150);
    expect(tradingPayoutFields.safeParse({ date: "2026-12-02", firm: "FTMO", amountUsd: "0", amountEur: "", note: "" }).success).toBe(false);
    expect(tradingPayoutFields.safeParse({ date: "2026-12-02", firm: "", amountUsd: "10", amountEur: "", note: "" }).success).toBe(false);
  });

  it("maakt een omschrijving en leest de propfirm er weer uit", () => {
    expect(payoutDescription("Topstep", "")).toBe("Topstep payout");
    expect(payoutDescription("Topstep", "2e payout")).toBe("Topstep payout · 2e payout");
    expect(firmOf("Topstep payout · 2e payout")).toBe("Topstep");
    expect(firmOf("Apex payout")).toBe("Apex");
    expect(formatDollar(125000)).toBe("$1.250,00");
  });

  it("telt payouts op, ook per jaar", () => {
    const p = (date: string, usd: number, eur: number) => ({
      id: date,
      entry_date: date,
      amount_cents: eur,
      amount_usd_cents: usd,
      description: "Topstep payout",
      created_at: date,
    });
    const stats = payoutStats([p("2026-11-02", 100000, 90000), p("2025-06-01", 50000, 46000)], TODAY);
    expect(stats).toEqual({ count: 2, usdTotal: 150000, eurTotal: 136000, usdThisYear: 100000, eurThisYear: 90000, largestUsd: 100000 });
  });
});

describe("betalingen en projecten per periode", () => {
  const pay = (over: Partial<Payment>): Payment => ({
    id: "x",
    name: "x",
    amount_cents: 1000,
    due_date: "2026-12-10",
    repeat: "none",
    anchor_day: null,
    paid_at: null,
    created_at: "2026-11-01T00:00:00Z",
    ...over,
  });

  it("telt terugkerende betalingen elke keer dat ze in de periode vallen", () => {
    const list = [
      pay({ repeat: "monthly", due_date: "2026-12-05", amount_cents: 2000 }),
      pay({ due_date: "2026-11-20", amount_cents: 500 }), // te laat: telt mee
      pay({ due_date: "2027-03-01" }),
      pay({ amount_cents: null }),
      pay({ paid_at: "2026-11-30T10:00:00Z" }), // betaald
    ];
    expect(upcomingCost(list, "2026-12-31")).toEqual({ cents: 2500, count: 3, unknown: 1 });
    expect(upcomingCost(list, "2027-05-31")).toEqual({ cents: 2000 * 6 + 500 + 1000, count: 9, unknown: 1 });
  });

  it("geeft inkomsten per project in een periode", () => {
    const e = (date: string, cents: number, project: string | null) => ({ entry_date: date, amount_cents: cents, project_id: project });
    const projects = [
      { id: "a", name: "Website" },
      { id: "b", name: "App" },
    ];
    const list = [e("2026-12-01", 5000, "a"), e("2026-12-02", 7000, "b"), e("2026-11-01", 9000, "a"), e("2026-12-01", -100, "a"), e("2026-12-01", 300, null)];
    expect(incomeByProject(list, projects, "2026-12-01", TODAY)).toEqual([
      { id: "b", name: "App", income: 7000, count: 1 },
      { id: "a", name: "Website", income: 5000, count: 1 },
    ]);
  });
});
