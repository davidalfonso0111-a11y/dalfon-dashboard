import { describe, expect, it } from "vitest";
import { compareByMonth, cryptoToAuto, diffIsOk, wiseToAuto, type CryptoChange } from "@/lib/finance/auto";

const change = (over: Partial<CryptoChange>): CryptoChange => ({
  id: "c1",
  holding_name: "Ledger",
  delta_sats: 1_000_000,
  price_eur: 80_000,
  is_start: false,
  changed_at: "2026-10-05T10:00:00Z",
  ...over,
});

describe("automatisch: crypto", () => {
  it("rekent wijzigingen om met de koers van toen, anders die van nu, en slaat het beginsaldo over", () => {
    const items = cryptoToAuto(
      [
        change({ id: "a" }),
        change({ id: "b", delta_sats: -500_000, price_eur: null }),
        change({ id: "start", is_start: true }),
      ],
      90_000,
    );
    expect(items.map((i) => [i.id, i.sign, i.eurCents, i.date])).toEqual([
      ["crypto-a", 1, 80_000, "2026-10-05"],
      ["crypto-b", -1, -45_000, "2026-10-05"],
    ]);
    expect(items[0].title).toBe("BTC erbij: Ledger");
    expect(cryptoToAuto([change({ price_eur: null })], null)[0].eurCents).toBeNull();
  });
});

describe("automatisch: vergelijken met zelf ingegeven", () => {
  const auto = [
    ...wiseToAuto([
      { id: "w1", date: "2026-11-03", title: "Payout", type: "TRANSFER", amount: 500, currency: "EUR", eurCents: 50_000 },
      { id: "w2", date: "2026-11-04", title: "Huur", type: "TRANSFER", amount: -200, currency: "EUR", eurCents: -20_000 },
      { id: "w3", date: "2026-10-04", title: "USD", type: "TRANSFER", amount: 100, currency: "USD", eurCents: 9_000 },
    ]),
    ...cryptoToAuto([change({})], null),
  ];

  it("zet per maand automatisch naast zelf ingegeven, nieuwste eerst, met het verschil", () => {
    const rows = compareByMonth(auto, [{ date: "2026-11-10", cents: 30_000 }, { date: "2026-10-01", cents: 50_000 }], "2026-09", "2026-11");
    expect(rows.map((r) => [r.month, r.autoNet, r.manualNet, r.diff])).toEqual([
      ["2026-11", 30_000, 30_000, 0],
      ["2026-10", 89_000, 50_000, -39_000],
      ["2026-09", 0, 0, 0],
    ]);
    expect(diffIsOk(rows[0])).toBe(true);
    expect(diffIsOk(rows[1])).toBe(false);
    expect(auto[2].approx).toBe(true);
  });

  it("kleine verschillen (afronding of koers) tellen als klopt", () => {
    expect(diffIsOk({ diff: 80, autoNet: 1000 })).toBe(true);
    expect(diffIsOk({ diff: 900, autoNet: 100_000 })).toBe(true);
    expect(diffIsOk({ diff: 1_500, autoNet: 100_000 })).toBe(false);
  });
});
