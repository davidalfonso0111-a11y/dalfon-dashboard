import { describe, expect, it } from "vitest";
import {
  currenciesToConvert,
  describeWiseStatus,
  flowByMonth,
  monthsBetween,
  parseActivitiesPage,
  parseAmountText,
  stripTags,
  transactionsToEur,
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

const day = (iso: string) => iso.slice(0, 10);
const act = (over: Record<string, unknown>) => ({
  id: "a1",
  type: "TRANSFER",
  title: "<strong>Jan</strong>",
  description: "",
  primaryAmount: "100 EUR",
  status: "COMPLETED",
  createdOn: "2026-09-15T10:00:00.000Z",
  ...over,
});

describe("wise: transacties", () => {
  it("leest bedragteksten in Engelse notatie, met of zonder teken", () => {
    expect(parseAmountText("1,000.50 USD")).toEqual({ amount: 1000.5, currency: "USD", sign: 0 });
    expect(parseAmountText("+ 25 EUR")).toEqual({ amount: 25, currency: "EUR", sign: 1 });
    expect(parseAmountText("<positive>+ 25 EUR</positive>")).toMatchObject({ sign: 1 });
    expect(parseAmountText("− 12.5 EUR")).toMatchObject({ amount: 12.5, sign: -1 });
    expect(parseAmountText("150 JPY")).toMatchObject({ amount: 150, currency: "JPY" });
    expect(parseAmountText("veel geld")).toBeNull();
    expect(stripTags("<strong>A &amp; B</strong>")).toBe("A & B");
  });

  it("bepaalt in of uit, en slaat interne en niet-afgeronde activiteiten over", () => {
    const page = parseActivitiesPage(
      {
        cursor: "abc",
        activities: [
          act({ id: "uit" }),
          act({ id: "in", primaryAmount: "<positive>+ 200 EUR</positive>", title: "Payout" }),
          act({ id: "storting", type: "BALANCE_DEPOSIT", primaryAmount: "50 EUR" }),
          act({ id: "kaart", type: "CARD_PAYMENT", primaryAmount: "12.30 EUR", title: "<strong>Delhaize</strong>" }),
          act({ id: "titel-plus", title: "<positive>Terugbetaling</positive>", primaryAmount: "5 EUR" }),
          act({ id: "wissel", type: "AUTO_CONVERSION" }),
          act({ id: "bezig", status: "IN_PROGRESS" }),
          act({ id: "kapot", primaryAmount: "??" }),
          { rommel: 1 },
        ],
      },
      day,
    )!;
    expect(page.cursor).toBe("abc");
    expect(page.transactions.map((t) => [t.id, t.amount])).toEqual([
      ["uit", -100],
      ["in", 200],
      ["storting", 50],
      ["kaart", -12.3],
      ["titel-plus", 5],
    ]);
    expect(page.transactions[3].title).toBe("Delhaize");
    expect(parseActivitiesPage({ nope: 1 }, day)).toBeNull();
    expect(parseActivitiesPage({ activities: [], cursor: null }, day)).toEqual({ transactions: [], cursor: null });
  });

  it("telt per maand, ook lege maanden, en rekent vreemde munten om", () => {
    expect(monthsBetween("2026-09", "2027-01")).toEqual(["2026-09", "2026-10", "2026-11", "2026-12", "2027-01"]);
    const eur = transactionsToEur(
      [
        { id: "1", date: "2026-09-02", title: "a", type: "TRANSFER", amount: 100, currency: "USD" },
        { id: "2", date: "2026-09-03", title: "b", type: "TRANSFER", amount: -10, currency: "EUR" },
        { id: "3", date: "2026-10-03", title: "c", type: "TRANSFER", amount: 10, currency: "XYZ" },
      ],
      { USD: 0.9 },
    );
    expect(eur.map((t) => t.eurCents)).toEqual([9000, -1000, null]);
    const flow = flowByMonth(eur.map((t) => ({ date: t.date, cents: t.eurCents })), "2026-09", "2026-11");
    expect(flow).toEqual([
      { month: "2026-09", income: 9000, expenses: -1000, net: 8000, count: 2 },
      { month: "2026-10", income: 0, expenses: 0, net: 0, count: 0 },
      { month: "2026-11", income: 0, expenses: 0, net: 0, count: 0 },
    ]);
  });
});
