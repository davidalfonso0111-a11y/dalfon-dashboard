import { describe, expect, it } from "vitest";
import { DEFAULT_ORDER, IMPACT_IDS, moveSection, normalizeImpacts, normalizeOrder, toggleImpact } from "../src/lib/today-layout/logic";

describe("volgorde van Vandaag", () => {
  it("geeft de standaardvolgorde als er niets bewaard is", () => {
    expect(normalizeOrder(undefined)).toEqual([...DEFAULT_ORDER]);
    expect(normalizeOrder(null)).toEqual([...DEFAULT_ORDER]);
    expect(normalizeOrder([])).toEqual([...DEFAULT_ORDER]);
  });

  it("behoudt jouw volgorde", () => {
    const saved = ["payments", "agenda", "news", "mails", "tasks"];
    expect(normalizeOrder(saved)).toEqual(saved);
    // Nieuwe blokken komen bovenaan bij wie al een volgorde had opgeslagen.
    expect(normalizeOrder(["payments", "news", "tasks"])).toEqual(["agenda", "mails", "payments", "news", "tasks"]);
  });

  it("gooit onbekende en dubbele waarden weg en vult ontbrekende blokken aan", () => {
    expect(normalizeOrder(["tasks", "tasks", "kapot", 5, null])).toEqual(["agenda", "mails", "tasks", "news", "payments"]);
    expect(normalizeOrder("tekst")).toEqual([...DEFAULT_ORDER]);
  });

  it("schuift een blok omhoog en omlaag", () => {
    const order = ["news", "tasks", "payments"] as const satisfies readonly string[];
    expect(moveSection([...order], "tasks", "up")).toEqual(["tasks", "news", "payments"]);
    expect(moveSection([...order], "tasks", "down")).toEqual(["news", "payments", "tasks"]);
  });

  it("doet niets aan de rand en verandert de invoer niet", () => {
    const order = ["news", "tasks", "payments"] as const satisfies readonly string[];
    expect(moveSection([...order], "news", "up")).toEqual(order);
    expect(moveSection([...order], "payments", "down")).toEqual(order);
    expect(order).toEqual(["news", "tasks", "payments"]);
  });
});

describe("nieuws-folders kiezen", () => {
  it("toont alles als er niets of iets kapots bewaard is", () => {
    expect(normalizeImpacts(undefined)).toEqual([...IMPACT_IDS]);
    expect(normalizeImpacts([])).toEqual([...IMPACT_IDS]);
    expect(normalizeImpacts(["kapot", 3])).toEqual([...IMPACT_IDS]);
  });

  it("behoudt een geldige keuze, zonder dubbels en in vaste volgorde", () => {
    expect(normalizeImpacts(["low", "high", "high"])).toEqual(["high", "low"]);
  });

  it("zet een folder aan of uit", () => {
    expect(toggleImpact(["high", "medium", "low", "holiday"], "low")).toEqual(["high", "medium", "holiday"]);
    expect(toggleImpact(["high"], "low")).toEqual(["high", "low"]);
  });

  it("laat de laatste folder aan staan", () => {
    expect(toggleImpact(["high"], "high")).toEqual(["high"]);
  });
});
