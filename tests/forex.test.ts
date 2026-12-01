import { describe, expect, it } from "vitest";
import { feedCovers, parseFeed, todaysEvents } from "../src/lib/forex/rules";

const feed = [
  { title: "Bank Holiday", country: "JPY", date: "2026-10-11T19:00:00-04:00", impact: "Holiday", forecast: "", previous: "" },
  { title: "Bank Holiday", country: "USD", date: "2026-10-12T07:00:00-04:00", impact: "Holiday", forecast: "", previous: "" },
  { title: "CPI m/m", country: "USD", date: "2026-10-13T08:30:00-04:00", impact: "High", forecast: "0.3%", previous: "0.2%" },
  { title: "FOMC Member Speaks", country: "USD", date: "2026-10-13T10:00:00-04:00", impact: "Medium", forecast: "", previous: "" },
  { title: "Crude Oil Inventories", country: "USD", date: "2026-10-13T10:30:00-04:00", impact: "Low", forecast: "", previous: "" },
  { title: "German ZEW", country: "EUR", date: "2026-10-13T05:00:00-04:00", impact: "High", forecast: "", previous: "" },
  { title: "Early USD item", country: "USD", date: "2026-10-13T03:00:00-04:00", impact: "Medium", forecast: "", previous: "" },
];

describe("ForexFactory-feed lezen", () => {
  it("zet tijden om naar Belgische dagen", () => {
    const events = parseFeed(feed);
    expect(events).toHaveLength(7);
    // 08:30 New York = 14:30 Brussel, zelfde dag
    expect(events.find((e) => e.title === "CPI m/m")?.day).toBe("2026-10-13");
    // 19:00 New York op zondag = 01:00 Brussel op maandag
    expect(events[0].day).toBe("2026-10-12");
  });

  it("slaat kapotte regels over in plaats van te crashen", () => {
    const events = parseFeed([
      null,
      "tekst",
      { title: "x" },
      { title: "x", country: "USD", date: "geen datum", impact: "High" },
      { title: "x", country: "USD", date: "2026-10-13T08:30:00-04:00", impact: "Onbekend" },
      { title: "ok", country: "usd", date: "2026-10-13T08:30:00-04:00", impact: "high" },
    ]);
    expect(events).toHaveLength(1);
    expect(events[0].country).toBe("USD");
    expect(events[0].impact).toBe("high");
  });

  it("geeft niets terug als de feed geen lijst is", () => {
    expect(parseFeed({ error: "rate limited" })).toEqual([]);
    expect(parseFeed(null)).toEqual([]);
  });
});

describe("USD-nieuws van vandaag", () => {
  const events = parseFeed(feed);

  it("toont rood, oranje, geel en bank holidays van USD, zonder andere landen", () => {
    const today = todaysEvents(events, "2026-10-13");
    expect(today.map((e) => e.title)).toEqual(["Early USD item", "CPI m/m", "FOMC Member Speaks", "Crude Oil Inventories"]);
    expect(today.every((e) => e.country === "USD")).toBe(true);
  });

  it("toont een USD bank holiday", () => {
    const today = todaysEvents(events, "2026-10-12");
    expect(today).toHaveLength(1);
    expect(today[0].impact).toBe("holiday");
  });

  it("zet holidays vóór de rest", () => {
    const mixed = parseFeed([
      { title: "CPI", country: "USD", date: "2026-10-12T02:00:00-04:00", impact: "High" },
      { title: "Bank Holiday", country: "USD", date: "2026-10-12T07:00:00-04:00", impact: "Holiday" },
    ]);
    expect(todaysEvents(mixed, "2026-10-12").map((e) => e.impact)).toEqual(["holiday", "high"]);
  });

  it("filtert op de gekozen folders", () => {
    expect(todaysEvents(events, "2026-10-13", ["high"]).map((e) => e.title)).toEqual(["CPI m/m"]);
    expect(todaysEvents(events, "2026-10-13", ["low"]).map((e) => e.title)).toEqual(["Crude Oil Inventories"]);
    expect(todaysEvents(events, "2026-10-12", ["high", "medium"])).toEqual([]);
  });

  it("geeft een lege lijst voor een dag zonder nieuws", () => {
    expect(todaysEvents(events, "2026-10-20")).toEqual([]);
  });
});

describe("dekt de kalender vandaag?", () => {
  const events = parseFeed(feed);
  it("ja binnen de week en in het weekend erna", () => {
    expect(feedCovers(events, "2026-10-12")).toBe(true);
    expect(feedCovers(events, "2026-10-13")).toBe(true);
    expect(feedCovers(events, "2026-10-15")).toBe(true); // nog niet voorbij de laatste dag + 2
  });
  it("nee voor een andere week of een lege feed", () => {
    expect(feedCovers(events, "2026-10-19")).toBe(false);
    expect(feedCovers(events, "2026-10-01")).toBe(false);
    expect(feedCovers([], "2026-10-13")).toBe(false);
  });
});
