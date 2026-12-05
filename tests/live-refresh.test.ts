import { describe, expect, it } from "vitest";
import { refreshIntervalFor } from "@/components/live-refresh";

describe("live verversen", () => {
  it("ververst de AI Clipper het snelst", () => {
    expect(refreshIntervalFor("/clipping")).toBe(10_000);
  });
  it("ververst pagina's met externe diensten trager", () => {
    expect(refreshIntervalFor("/tokens")).toBe(60_000);
    expect(refreshIntervalFor("/projecten/portfolio")).toBe(60_000);
    expect(refreshIntervalFor("/n8n")).toBe(60_000);
  });
  it("ververst niet vanzelf op instellingen en gebruikers", () => {
    expect(refreshIntervalFor("/instellingen")).toBe(0);
    expect(refreshIntervalFor("/gebruikers")).toBe(0);
  });
  it("ververst de rest elke 20 seconden", () => {
    expect(refreshIntervalFor("/")).toBe(20_000);
    expect(refreshIntervalFor("/taken")).toBe(20_000);
  });
});
