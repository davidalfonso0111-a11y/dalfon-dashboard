import { describe, expect, it } from "vitest";
import {
  currenciesToConvert,
  describeWiseStatus,
  parseBalances,
  parseRate,
  pickProfileId,
  toEur,
  wiseTotals,
} from "@/lib/wise/rules";

const balancesJson = [
  { id: 1, currency: "EUR", type: "STANDARD", name: null, amount: { value: 1234.56, currency: "EUR" } },
  { id: 2, currency: "USD", type: "STANDARD", name: null, amount: { value: 1000, currency: "USD" } },
  { id: 3, currency: "EUR", type: "SAVINGS", name: "Buffer", amount: { value: 500, currency: "EUR" } },
  { id: 4, currency: "GBP", type: "STANDARD", name: null, amount: { value: 0, currency: "GBP" } },
  { id: 5, currency: "CHF", type: "STANDARD", name: null, amount: { value: 10, currency: "CHF" } },
  { id: 6, currency: "eur", type: "WEIRD", amount: { value: 1, currency: "EUR" } },
  { nonsense: true },
];

describe("wise: profiel", () => {
  it("kiest het persoonlijke profiel", () => {
    expect(pickProfileId([{ id: 9, type: "BUSINESS" }, { id: 7, type: "PERSONAL" }])).toBe("7");
    expect(pickProfileId([{ id: 9, type: "business" }])).toBe("9");
    expect(pickProfileId([])).toBeNull();
    expect(pickProfileId({})).toBeNull();
  });
});

describe("wise: saldi", () => {
  it("leest saldi streng in en slaat rommel over", () => {
    const b = parseBalances(balancesJson)!;
    expect(b.map((x) => x.id)).toEqual(["5", "1", "2", "4", "3"]);
    expect(b.find((x) => x.id === "3")).toMatchObject({ type: "SAVINGS", name: "Buffer", amount: 500 });
    expect(parseBalances({ error: true })).toBeNull();
  });

  it("rekent om naar euro en telt niets mee zonder koers", () => {
    const b = parseBalances(balancesJson)!;
    expect(currenciesToConvert(b)).toEqual(["CHF", "USD"]);
    const eur = toEur(b, { USD: 0.9, CHF: null });
    expect(eur.find((x) => x.currency === "USD")!.eurCents).toBe(90000);
    expect(eur.find((x) => x.currency === "GBP")!.eurCents).toBe(0);
    expect(wiseTotals(eur)).toEqual({ cashCents: 123456 + 90000, savingsCents: 50000, missingRates: ["CHF"] });
  });

  it("leest een koers en weigert rare waarden", () => {
    expect(parseRate([{ rate: 0.92, source: "USD", target: "EUR", time: "x" }], "USD")).toBe(0.92);
    expect(parseRate([{ rate: 0.92, source: "GBP", target: "EUR" }], "USD")).toBeNull();
    expect(parseRate([{ rate: 1e9, source: "USD", target: "EUR" }], "USD")).toBeNull();
    expect(parseRate([], "USD")).toBeNull();
  });

  it("geeft een begrijpelijke fout per status", () => {
    expect(describeWiseStatus(401)).toMatch(/token/);
    expect(describeWiseStatus(500)).toMatch(/niet zoals verwacht/);
  });
});
