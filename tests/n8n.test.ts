import { describe, expect, it } from "vitest";
import {
  describeHttpError,
  ago,
  describeInstanceError,
  isFailure,
  parseN8nStatus,
  runStatus,
  safeLink,
  splitWorkflows,
} from "../src/lib/n8n/rules";

const sample = {
  generatedAt: "2026-10-12T19:00:00.000Z",
  instances: [
    {
      key: "AB",
      label: "AB",
      baseUrl: "https://n8n.abtest.website",
      configured: true,
      error: null,
      total: 3,
      active: 2,
    },
    {
      key: "QKB",
      label: "QKB",
      baseUrl: "http://n8n.example.sslip.io",
      configured: true,
      error: "The operation was aborted due to timeout",
      total: 0,
      active: 0,
    },
  ],
  summary: { total: 3, active: 2, runningCount: 0, errors24h: 1 },
  workflows: [
    {
      id: "a",
      name: "news-alert",
      instance: "AB",
      active: true,
      tags: [],
      lastRun: { status: "success", startedAt: "2026-10-12T18:55:00.000Z", mode: "trigger" },
      ratio: { success: 53, fail: 0, total: 53 },
      url: "https://n8n.abtest.website/workflow/a",
    },
    {
      id: "b",
      name: "kapotte-flow",
      instance: "AB",
      active: true,
      lastRun: { status: "error", startedAt: "2026-10-12T10:00:00.000Z", mode: "trigger" },
      ratio: { success: 1, fail: 4, total: 5 },
      url: "https://n8n.abtest.website/workflow/b",
    },
    {
      id: "c",
      name: "oud",
      instance: "AB",
      active: false,
      lastRun: null,
      ratio: { success: 0, fail: 0, total: 0 },
    },
  ],
  feed: [{ time: "2026-10-12T18:55:00.000Z", instance: "AB", name: "news-alert", status: "success" }],
};

describe("parseN8nStatus", () => {
  it("leest een geldig antwoord", () => {
    const s = parseN8nStatus(sample);
    expect(s).not.toBeNull();
    expect(s?.workflows).toHaveLength(3);
    expect(s?.instances).toHaveLength(2);
    expect(s?.errors24h).toBe(1);
    expect(s?.workflows[0].lastStatus).toBe("success");
    expect(s?.workflows[2].lastStatus).toBeNull();
  });

  it("toont alleen de gekozen n8n's", () => {
    const s = parseN8nStatus(sample, ["ab"]);
    expect(s?.instances.map((i) => i.key)).toEqual(["AB"]);
    expect(s?.workflows).toHaveLength(3);
    const none = parseN8nStatus(sample, ["QKB"]);
    expect(none?.instances.map((i) => i.key)).toEqual(["QKB"]);
    expect(none?.workflows).toHaveLength(0);
    expect(none?.feed).toHaveLength(0);
  });

  it("zonder filter blijft alles zichtbaar", () => {
    expect(parseN8nStatus(sample)?.instances).toHaveLength(2);
    expect(parseN8nStatus(sample, undefined)?.instances).toHaveLength(2);
  });

  it("weigert onzin of een verkeerde vorm", () => {
    expect(parseN8nStatus(null)).toBeNull();
    expect(parseN8nStatus("tekst")).toBeNull();
    expect(parseN8nStatus({})).toBeNull();
    expect(parseN8nStatus({ instances: "x", workflows: [] })).toBeNull();
  });

  it("slaat kapotte items over in plaats van alles te laten falen", () => {
    const s = parseN8nStatus({ ...sample, workflows: [...sample.workflows, { id: 5 }, "x", null] });
    expect(s?.workflows).toHaveLength(3);
  });

  it("laat gevaarlijke links weg", () => {
    const evil = {
      ...sample,
      workflows: [{ ...sample.workflows[0], url: "javascript:alert(1)" }],
      instances: [{ ...sample.instances[0], baseUrl: "javascript:alert(1)" }],
    };
    const s = parseN8nStatus(evil);
    expect(s?.workflows[0].url).toBeNull();
    expect(s?.instances[0].baseUrl).toBeNull();
  });

  it("weigert extreem lange teksten", () => {
    const big = { ...sample, workflows: [{ ...sample.workflows[0], name: "x".repeat(5000) }] };
    expect(parseN8nStatus(big)?.workflows).toHaveLength(0);
  });
});

describe("safeLink", () => {
  it("laat alleen http(s) door", () => {
    expect(safeLink("https://a.be/x")).toBe("https://a.be/x");
    expect(safeLink("http://a.be/")).toBe("http://a.be/");
    expect(safeLink("javascript:alert(1)")).toBeNull();
    expect(safeLink("data:text/html,x")).toBeNull();
    expect(safeLink("")).toBeNull();
    expect(safeLink(undefined)).toBeNull();
  });
});

describe("statuslabels", () => {
  it("vertaalt n8n-statussen", () => {
    expect(runStatus("success")).toEqual({ label: "Gelukt", tone: "ok" });
    expect(runStatus("error").tone).toBe("bad");
    expect(runStatus("crashed").tone).toBe("bad");
    expect(runStatus("running").tone).toBe("busy");
    expect(runStatus(null).label).toBe("Nog niet gelopen");
    expect(isFailure("error")).toBe(true);
    expect(isFailure("success")).toBe(false);
  });

  it("geeft begrijpelijke foutmeldingen", () => {
    expect(describeInstanceError("The operation was aborted due to timeout")).toMatch(/time-out/);
    expect(describeInstanceError("QKB HTTP 401")).toMatch(/geweigerd/i);
    expect(describeInstanceError("AB HTTP 502")).toMatch(/serverfout/);
  });
});

describe("splitWorkflows", () => {
  it("zet mislukte actieve workflows bovenaan en scheidt niet-actieve", () => {
    const s = parseN8nStatus(sample)!;
    const { active, inactive } = splitWorkflows(s.workflows);
    expect(active.map((w) => w.id)).toEqual(["b", "a"]);
    expect(inactive.map((w) => w.id)).toEqual(["c"]);
  });
});

describe("ago", () => {
  const now = new Date("2026-10-12T19:00:00Z");
  it("toont een leesbare tijd", () => {
    expect(ago("2026-10-12T18:59:50Z", now)).toBe("zojuist");
    expect(ago("2026-10-12T18:45:00Z", now)).toBe("15 min geleden");
    expect(ago("2026-10-12T16:00:00Z", now)).toBe("3 u geleden");
    expect(ago("2026-10-09T19:00:00Z", now)).toBe("3 d geleden");
    expect(ago(null, now)).toBeNull();
    expect(ago("onzin", now)).toBeNull();
  });
});

import { mergeN8nStatus } from "@/lib/n8n/rules";

describe("mergeN8nStatus", () => {
  const base = { generatedAt: null, workflows: [], errors24h: 1 };
  const inst = (key: string) => ({ key, label: key, baseUrl: null, configured: true, error: null, total: 0, active: 0 });
  it("voegt meerdere antwoorden samen en laat dubbele n8n's weg", () => {
    const m = mergeN8nStatus([
      { ...base, instances: [inst("AB")], feed: [{ time: "2026-10-27T10:00:00Z", instance: "AB", name: "a", status: "success" }] },
      { ...base, generatedAt: "2026-10-27T11:00:00Z", instances: [inst("Oronero"), inst("ab")], feed: [{ time: "2026-10-27T12:00:00Z", instance: "Oronero", name: "b", status: "error" }] },
    ]);
    expect(m.instances.map((i) => i.key)).toEqual(["AB", "Oronero"]);
    expect(m.feed[0].name).toBe("b");
    expect(m.errors24h).toBe(2);
    expect(m.generatedAt).toBe("2026-10-27T11:00:00Z");
  });
});

describe("describeHttpError", () => {
  it("legt een 404 uit met de naam van de statusworkflow", () => {
    const msg = describeHttpError(404, "voorbeeld.dev");
    expect(msg).toContain("404");
    expect(msg).toContain("Dashboard – Workflowstatus");
  });
  it("noemt de API-sleutel bij een 500", () => {
    expect(describeHttpError(500, "voorbeeld.dev")).toContain("API-sleutel");
  });
  it("toont andere codes gewoon", () => {
    expect(describeHttpError(503, "voorbeeld.dev")).toContain("503");
  });
});
