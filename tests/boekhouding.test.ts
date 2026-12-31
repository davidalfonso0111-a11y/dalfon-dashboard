import { describe, expect, it } from "vitest";
import { buildLines, badgeOf, openDebts, receivedByMonth, type BankTx } from "@/lib/boekhouding/logic";
import { buildReport, parseQuarter, previousQuarter } from "@/lib/boekhouding/report";
import { reportXlsx } from "@/lib/boekhouding/xlsx";
import { reportPdf } from "@/lib/boekhouding/pdf";
import { generateKeyPairSync, createVerify } from "node:crypto";
import { makeJwt, parseTransactions } from "@/lib/enablebanking/rules";
import type { LedgerEntry } from "@/lib/ledger/logic";

const entry = (id: string, date: string, cents: number, extra: Partial<LedgerEntry> = {}): LedgerEntry => ({
  project_id: null,
  project_name: null,
  id,
  entry_month: `${date.slice(0, 7)}-01`,
  entry_date: date,
  amount_cents: cents,
  category: "other",
  source: "other",
  description: id,
  created_at: `${date}T10:00:00Z`,
  ...extra,
});
const tx = (ref: string, date: string, cents: number, bank: "wise" | "ing" = "ing"): BankTx => ({ ref, bank, date, title: ref, cents });

describe("boekhouding", () => {
  it("koppelt een geboekte uitgave aan de bankbetaling in plaats van ze dubbel te tellen", () => {
    const lines = buildLines([entry("a", "2026-12-01", -2345)], [tx("t1", "2026-12-02", -2345)], []);
    expect(lines).toHaveLength(1);
    expect(lines[0].paid).toBe("ing");
    expect(badgeOf(lines[0])).toBe("missing");
  });

  it("koppelt cash nooit aan de bank", () => {
    const lines = buildLines([entry("a", "2026-12-01", -500, { paid_with: "cash" })], [tx("t1", "2026-12-01", -500)], []);
    expect(lines).toHaveLength(2);
  });

  it("telt eigen geld en overschrijvingen tussen eigen rekeningen niet als inkomst", () => {
    const lines = buildLines(
      [entry("eigen", "2026-12-03", 50000, { category: "capital_in" }), entry("klant", "2026-12-04", 85000, { source: "projects", client: "Belles Creator", category: "project_income" })],
      [tx("uit", "2026-12-05", -10000, "ing"), tx("in", "2026-12-05", 10000, "wise")],
      [],
    );
    const received = receivedByMonth(lines, ["2026-11", "2026-12"]);
    expect(received.totals).toEqual([0, 85000]);
    expect(received.rows.some((r) => r.sub && r.label === "Belles Creator")).toBe(true);
  });

  it("zet de dringendste schuld eerst", () => {
    const debts = openDebts(
      [
        { name: "later", total_cents: 1000, paid_cents: 0, due_date: null, urgency: "laag" },
        { name: "nu", total_cents: 1000, paid_cents: 200, due_date: "2027-01-05", urgency: "normaal" },
        { name: "klaar", total_cents: 1000, paid_cents: 1000, due_date: null, urgency: "hoog" },
      ],
      "2026-12-31",
    );
    expect(debts.map((d) => d.name)).toEqual(["nu", "later"]);
    expect(debts[0]).toMatchObject({ label: "hoog", days: 5, restCents: 800 });
  });
});

describe("kwartaalbestand", () => {
  const lines = buildLines(
    [
      entry("=1+1", "2026-10-03", -2500, { category: "food" }),
      entry("Belles", "2026-11-04", 85000, { source: "projects", client: "Belles Creator", category: "project_income" }),
      entry("eigen", "2026-12-03", 50000, { category: "capital_in" }),
      entry("vorig kwartaal", "2026-09-30", -999),
    ],
    [],
    [],
  );
  const report = buildReport("2026-Q4", { lines, receipts: [], debts: [], btc: { nowSats: 150_000, flows: [{ date: "2027-01-02", deltaSats: 50_000, eurCents: 100 }] }, today: "2027-01-03" })!;

  it("rekent de juiste maanden en het resultaat zonder eigen geld", () => {
    expect(parseQuarter("2026-Q4")).toMatchObject({ from: "2026-10-01", to: "2026-12-31" });
    expect(previousQuarter("2027-Q1")).toBe("2026-Q4");
    expect(parseQuarter("2026-Q5")).toBeNull();
    expect(report.sections[0].total).toEqual(["Resultaat", -25, 850, 0, 825]);
    expect(report.sections.find((s) => s.title === "Bitcoin")!.rows.at(-1)![1]).toContain("0,001");
  });

  it("maakt een Excel zonder formules en een pdf", async () => {
    const xlsx = Buffer.from(reportXlsx(report));
    expect(xlsx.subarray(0, 2).toString()).toBe("PK");
    expect(xlsx.toString("utf8")).not.toContain("<f>");
    const pdf = await reportPdf(report, []);
    expect(Buffer.from(pdf.subarray(0, 4)).toString()).toBe("%PDF");
  });
});

describe("enable banking", () => {
  it("tekent een geldige JWT", () => {
    const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048, privateKeyEncoding: { type: "pkcs8", format: "pem" }, publicKeyEncoding: { type: "spki", format: "pem" } });
    const [head, body, sig] = makeJwt("app-id", privateKey, 1000).split(".");
    expect(JSON.parse(Buffer.from(head, "base64url").toString())).toMatchObject({ alg: "RS256", kid: "app-id" });
    expect(createVerify("RSA-SHA256").update(`${head}.${body}`).verify(publicKey, sig, "base64url")).toBe(true);
  });

  it("leest alleen geboekte euro-transacties, met het juiste teken", () => {
    const page = parseTransactions({
      transactions: [
        { entry_reference: "a", status: "BOOK", credit_debit_indicator: "DBIT", transaction_amount: { amount: "12.50", currency: "EUR" }, booking_date: "2026-12-01", creditor: { name: "Colruyt" } },
        { entry_reference: "b", status: "PDNG", credit_debit_indicator: "CRDT", transaction_amount: { amount: "5.00", currency: "EUR" }, booking_date: "2026-12-01" },
      ],
    }, "rekening");
    expect(page?.txs).toEqual([{ ref: "ing:a", bank: "ing", date: "2026-12-01", title: "Colruyt", cents: -1250 }]);
  });
});
