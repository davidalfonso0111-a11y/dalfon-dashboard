import { describe, expect, it } from "vitest";
import { leesGetal } from "@/components/vloeibaar-glas";

describe("rollende getallen", () => {
  it("leest bedragen, percentages en aantallen", () => {
    expect(leesGetal("€ 1.234,56")).toEqual({ voor: "€ ", waarde: 1234.56, decimalen: 2, na: "" });
    expect(leesGetal("−$763")).toMatchObject({ voor: "−$", waarde: 763, decimalen: 0 });
    expect(leesGetal("43%")).toMatchObject({ waarde: 43, na: "%" });
    expect(leesGetal("12 trades")).toMatchObject({ waarde: 12, na: " trades" });
  });
  it("laat tijden, datums en tekst met meer getallen met rust", () => {
    expect(leesGetal("15:30")).toBeNull();
    expect(leesGetal("22/12/2026")).toBeNull();
    expect(leesGetal("3 van 5")).toBeNull();
    expect(leesGetal("Trading")).toBeNull();
  });
});
