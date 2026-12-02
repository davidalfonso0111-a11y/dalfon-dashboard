import { describe, expect, it } from "vitest";
import {
  centsToInput,
  dueSoon,
  formatEuro,
  groupPayments,
  monthlyRecurringCents,
  nextDueDate,
  paymentDueLabel,
  type Payment,
} from "../src/lib/payments/logic";
import { parseAmountToCents, createPaymentSchema } from "../src/lib/payments/schema";

function pay(over: Partial<Payment> = {}): Payment {
  return {
    id: "p",
    name: "Hosting",
    amount_cents: 1000,
    due_date: "2026-10-20",
    repeat: "monthly",
    anchor_day: 20,
    paid_at: null,
    created_at: "2026-10-01T00:00:00Z",
    ...over,
  };
}

describe("nextDueDate", () => {
  it("schuift maandelijks één maand op, zelfde dag", () => {
    expect(nextDueDate("2026-10-20", "monthly", 20)).toBe("2026-11-20");
  });

  it("gaat over het jaareinde", () => {
    expect(nextDueDate("2026-12-15", "monthly", 15)).toBe("2027-01-15");
  });

  it("valt terug op het einde van een korte maand en keert daarna terug", () => {
    const feb = nextDueDate("2026-01-31", "monthly", 31);
    expect(feb).toBe("2026-02-28");
    expect(nextDueDate(feb, "monthly", 31)).toBe("2026-03-31");
    expect(nextDueDate("2026-03-31", "monthly", 31)).toBe("2026-04-30");
  });

  it("schaltjaar: 29 feb jaarlijks", () => {
    expect(nextDueDate("2028-02-29", "yearly", 29)).toBe("2029-02-28");
    expect(nextDueDate("2031-02-28", "yearly", 29)).toBe("2032-02-29");
  });

  it("jaarlijks schuift een jaar op", () => {
    expect(nextDueDate("2026-10-12", "yearly", 12)).toBe("2027-10-12");
  });

  it("eenmalig blijft ongewijzigd", () => {
    expect(nextDueDate("2026-10-12", "none", 12)).toBe("2026-10-12");
  });
});

describe("groepering en Vandaag", () => {
  const today = "2026-10-12";

  it("verdeelt in te laat, binnen 7 dagen en later", () => {
    const g = groupPayments(
      [
        pay({ id: "a", due_date: "2026-10-10" }),
        pay({ id: "b", due_date: "2026-10-12" }),
        pay({ id: "c", due_date: "2026-10-19" }),
        pay({ id: "d", due_date: "2026-10-20" }),
      ],
      today,
    );
    expect(g.overdue.map((p) => p.id)).toEqual(["a"]);
    expect(g.soon.map((p) => p.id)).toEqual(["b", "c"]);
    expect(g.later.map((p) => p.id)).toEqual(["d"]);
  });

  it("Vandaag toont te late en nabije betalingen, nooit verre of betaalde", () => {
    const list = [
      pay({ id: "late", due_date: "2026-10-01" }),
      pay({ id: "near", due_date: "2026-10-18" }),
      pay({ id: "far", due_date: "2026-11-30" }),
      pay({ id: "paid", repeat: "none", paid_at: "2026-10-05T10:00:00Z", due_date: "2026-10-13" }),
    ];
    expect(dueSoon(list, today).map((p) => p.id)).toEqual(["late", "near"]);
  });

  it("een terugkerende betaling blijft altijd open, ook met paid_at", () => {
    const g = groupPayments(
      [pay({ id: "r", due_date: "2026-11-12", paid_at: "2026-10-12T08:00:00Z" })],
      today,
    );
    expect(g.later.map((p) => p.id)).toEqual(["r"]);
    expect(g.paid).toHaveLength(0);
  });

  it("een betaalde eenmalige betaling gaat naar Betaald", () => {
    const g = groupPayments([pay({ repeat: "none", paid_at: "2026-10-05T10:00:00Z" })], today);
    expect(g.paid).toHaveLength(1);
  });
});

describe("labels en bedragen", () => {
  it("geeft duidelijke labels", () => {
    expect(paymentDueLabel("2026-10-10", "2026-10-12")).toEqual({ text: "2 dagen te laat", tone: "overdue" });
    expect(paymentDueLabel("2026-10-12", "2026-10-12").text).toBe("Vandaag");
    expect(paymentDueLabel("2026-10-13", "2026-10-12").text).toBe("Morgen");
    expect(paymentDueLabel("2026-10-15", "2026-10-12").tone).toBe("soon");
    expect(paymentDueLabel("2026-12-01", "2026-10-12").tone).toBe("later");
  });

  it("leest bedragen met komma of punt", () => {
    expect(parseAmountToCents("9,99")).toBe(999);
    expect(parseAmountToCents("9.99")).toBe(999);
    expect(parseAmountToCents("10")).toBe(1000);
    expect(parseAmountToCents("€ 12,5")).toBe(1250);
    expect(parseAmountToCents("")).toBeNull();
  });

  it("weigert ongeldige bedragen", () => {
    for (const bad of ["-5", "abc", "1,234", "1e5", "99999999", "9,99,1", "0x10"]) {
      expect(parseAmountToCents(bad), bad).toBe("invalid");
    }
  });

  it("zet eurocent om naar tekst", () => {
    expect(centsToInput(999)).toBe("9,99");
    expect(centsToInput(1000)).toBe("10,00");
    expect(centsToInput(null)).toBe("");
    expect(formatEuro(999)).toContain("9,99");
  });

  it("rekent het gemiddelde per maand uit (jaarlijks / 12, eenmalig telt niet)", () => {
    const total = monthlyRecurringCents([
      pay({ amount_cents: 1000, repeat: "monthly" }),
      pay({ amount_cents: 12000, repeat: "yearly" }),
      pay({ amount_cents: 5000, repeat: "none" }),
      pay({ amount_cents: null, repeat: "monthly" }),
    ]);
    expect(total).toBe(2000);
  });
});

describe("validatie", () => {
  it("accepteert een geldige betaling", () => {
    const r = createPaymentSchema.safeParse({
      name: " Hosting ",
      amount: "9,99",
      dueDate: "2026-10-20",
      repeat: "monthly",
    });
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.name).toBe("Hosting");
      expect(r.data.amount).toBe(999);
    }
  });

  it("weigert lege naam, onzin-datum en onbekende herhaling", () => {
    const base = { name: "X", amount: "", dueDate: "2026-10-20", repeat: "monthly" };
    expect(createPaymentSchema.safeParse({ ...base, name: " " }).success).toBe(false);
    expect(createPaymentSchema.safeParse({ ...base, dueDate: "2026-02-31" }).success).toBe(false);
    expect(createPaymentSchema.safeParse({ ...base, dueDate: "" }).success).toBe(false);
    expect(createPaymentSchema.safeParse({ ...base, repeat: "weekly" }).success).toBe(false);
  });
});

describe("paymentLedgerRow", () => {
  it("boekt een betaalde maandelijkse huur als uitgave", async () => {
    const { paymentLedgerRow } = await import("../src/lib/payments/logic");
    expect(paymentLedgerRow({ id: "p1", name: " Huur ", amount_cents: 85000, repeat: "monthly" }, "2026-12-02")).toEqual({
      entry_date: "2026-12-02",
      amount_cents: -85000,
      category: "other",
      source: "other",
      payment_id: "p1",
      description: "Betaling: Huur (maandelijks)",
    });
  });
  it("eenmalig zonder herhaalwoord, en zonder bedrag niets", async () => {
    const { paymentLedgerRow } = await import("../src/lib/payments/logic");
    expect(paymentLedgerRow({ id: "p2", name: "Laptop", amount_cents: 120000, repeat: "none" }, "2026-12-02")?.description).toBe("Betaling: Laptop");
    expect(paymentLedgerRow({ id: "p3", name: "Iets", amount_cents: null, repeat: "yearly" }, "2026-12-02")).toBeNull();
  });
});
