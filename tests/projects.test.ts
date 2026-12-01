import { describe, expect, it } from "vitest";
import {
  displayUrl,
  linkTitle,
  reorderIds,
  toStatusChecks,
  type Project,
  type ProjectLink,
} from "@/lib/projects/logic";
import {
  addLinkSchema,
  createProjectSchema,
  moveProjectSchema,
  updateLinkSchema,
} from "@/lib/projects/schema";
import { summarizeStatus } from "@/lib/status/summary";
import type { CheckResult } from "@/lib/status/check-rules";

const ID = "3f2a8c1e-9b7d-4c6e-a1f0-5d4e3c2b1a09";

describe("reorderIds", () => {
  const ids = ["a", "b", "c"];

  it("verplaatst één stap omhoog of omlaag", () => {
    expect(reorderIds(ids, "b", "up")).toEqual(["b", "a", "c"]);
    expect(reorderIds(ids, "b", "down")).toEqual(["a", "c", "b"]);
  });

  it("verandert niets aan de randen of bij een onbekend id", () => {
    expect(reorderIds(ids, "a", "up")).toEqual(ids);
    expect(reorderIds(ids, "c", "down")).toEqual(ids);
    expect(reorderIds(ids, "x", "up")).toEqual(ids);
  });

  it("past de oorspronkelijke lijst niet aan", () => {
    const copy = [...ids];
    reorderIds(copy, "b", "up");
    expect(copy).toEqual(ids);
  });
});

describe("weergave", () => {
  it("combineert projectnaam en onderdeel zonder herhaling", () => {
    expect(linkTitle("Courier", "API")).toBe("Courier API");
    expect(linkTitle("Courier", "Courier platform")).toBe("Courier platform");
  });

  it("toont een URL kort", () => {
    expect(displayUrl("https://admin.oronerotemse.be/admin/login")).toBe(
      "admin.oronerotemse.be/admin/login",
    );
    expect(displayUrl("https://tekerv2.vercel.app/")).toBe("tekerv2.vercel.app");
  });
});

describe("validatie", () => {
  it("projectnaam: getrimd, niet leeg, niet te lang", () => {
    expect(createProjectSchema.parse({ name: "  Courier " })).toEqual({ name: "Courier" });
    expect(createProjectSchema.safeParse({ name: "   " }).success).toBe(false);
    expect(createProjectSchema.safeParse({ name: "x".repeat(61) }).success).toBe(false);
  });

  it("onderdeel: URL wordt gecontroleerd en genormaliseerd", () => {
    const ok = addLinkSchema.parse({
      projectId: ID,
      label: " Website ",
      url: "https://oronerotemse.be",
      kind: "website",
    });
    expect(ok.url).toBe("https://oronerotemse.be/");
    expect(ok.label).toBe("Website");
  });

  it("onderdeel: weigert onveilige URL's, onbekende types en foute id's", () => {
    const base = { projectId: ID, label: "X", url: "https://oronerotemse.be", kind: "website" };
    expect(addLinkSchema.safeParse({ ...base, url: "http://oronerotemse.be" }).success).toBe(false);
    expect(addLinkSchema.safeParse({ ...base, url: "https://127.0.0.1" }).success).toBe(false);
    expect(addLinkSchema.safeParse({ ...base, kind: "hack" }).success).toBe(false);
    expect(addLinkSchema.safeParse({ ...base, projectId: "1 OR 1=1" }).success).toBe(false);
    expect(updateLinkSchema.safeParse({ id: "nope", label: "X", url: base.url, kind: "n8n" }).success).toBe(false);
  });

  it("verplaatsen: alleen up of down", () => {
    expect(moveProjectSchema.safeParse({ id: ID, direction: "sideways" }).success).toBe(false);
    expect(moveProjectSchema.safeParse({ id: ID, direction: "up" }).success).toBe(true);
  });
});

describe("toStatusChecks → statuszin", () => {
  const link = (id: string, label: string, kind: ProjectLink["kind"] = "website"): ProjectLink => ({
    id,
    project_id: "p1",
    label,
    url: "https://voorbeeld.be/",
    kind,
    sort_order: 0,
    last_state: null,
    last_status: null,
    last_checked_at: null,
    last_ok_at: null,
  });
  const projects: Project[] = [
    { id: "p1", name: "Courier", sort_order: 0, github_repo: null, links: [link("l1", "Platform"), link("l2", "API", "api")] },
  ];
  const result = (state: CheckResult["state"]): CheckResult => ({
    state,
    statusCode: state === "ok" ? 200 : null,
    ms: 10,
    detail: "",
    checkedAt: "2026-10-12T17:00:00.000Z",
  });

  it("alles ok → 'Alles draait.'", () => {
    const checks = toStatusChecks(projects, new Map([["l1", result("ok")], ["l2", result("ok")]]));
    expect(summarizeStatus(checks).headline).toBe("Alles draait.");
  });

  it("een ontbrekend resultaat is onbekend en dus nooit groen", () => {
    const checks = toStatusChecks(projects, new Map([["l1", result("ok")]]));
    expect(checks.find((c) => c.id === "l2")?.state).toBe("unknown");
    expect(summarizeStatus(checks).tone).toBe("unknown");
  });

  it("een offline onderdeel maakt de zin rood en noemt het bij naam", () => {
    const checks = toStatusChecks(projects, new Map([["l1", result("ok")], ["l2", result("down")]]));
    const summary = summarizeStatus(checks);
    expect(summary.tone).toBe("bad");
    expect(summary.headline).toBe("Courier API werkt niet.");
  });

  it("geen onderdelen → nooit 'Alles draait.'", () => {
    expect(summarizeStatus(toStatusChecks([], new Map())).headline).not.toBe("Alles draait.");
  });
});
