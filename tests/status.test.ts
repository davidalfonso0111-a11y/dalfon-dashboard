import { describe, expect, it } from "vitest";
import { summarizeStatus, type StatusCheck } from "@/lib/status/summary";

const check = (id: string, state: StatusCheck["state"]): StatusCheck => ({
  id,
  label: id,
  state,
  checkedAt: state === "not_connected" ? null : "2026-10-12T16:00:00Z",
});

describe("summarizeStatus", () => {
  it("zonder controles is het nooit groen", () => {
    expect(summarizeStatus([]).tone).toBe("unknown");
    expect(summarizeStatus([check("a", "not_connected")]).tone).toBe("unknown");
  });

  it("onbekend telt nooit als 'Alles draait'", () => {
    const s = summarizeStatus([check("Site", "ok"), check("n8n", "unknown")]);
    expect(s.tone).toBe("unknown");
    expect(s.headline).not.toBe("Alles draait.");
  });

  it("één storing maakt het geheel rood", () => {
    const s = summarizeStatus([check("Site", "ok"), check("API", "down")]);
    expect(s.tone).toBe("bad");
    expect(s.problems.map((p) => p.id)).toEqual(["API"]);
  });

  it("alleen groen als alles echt ok is", () => {
    expect(summarizeStatus([check("a", "ok"), check("b", "ok")]).headline).toBe(
      "Alles draait.",
    );
  });
});
