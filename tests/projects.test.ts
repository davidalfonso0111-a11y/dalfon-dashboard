import { describe, expect, it } from "vitest";
import {
  dateTerm,
  searchProjects,
  clampProgress,
  deadlineLabel,
  displayUrl,
  filterProjects,
  linkTitle,
  parseView,
  projectStats,
  reorderIds,
  suggestedIdeas,
  toStatusChecks,
  type Project,
  type ProjectLink,
} from "@/lib/projects/logic";
import {
  addLinkSchema,
  createProjectSchema,
  moveProjectSchema,
  progressSchema,
  projectDetailsSchema,
  projectIncomeSchema,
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
    expect(createProjectSchema.parse({ name: "  Courier " })).toEqual({ name: "Courier", scope: "internal" });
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
    { ...baseProject("p1", "Courier"), links: [link("l1", "Platform"), link("l2", "API", "api")] },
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

function baseProject(id: string, name: string, extra: Partial<Project> = {}): Project {
  return {
    id,
    name,
    sort_order: 0,
    github_repo: null,
    description: null,
    scope: "internal",
    status: "active",
    progress: 0,
    client: null,
    budget_cents: null,
    deadline: null,
    idea_id: null,
    vercel_project_id: null,
    extra_vercel_ids: [],
    extra_github_repos: [],
    portfolio_text: null,
    finished_on: null,
    created_at: "2026-11-01T10:00:00Z",
    earned_cents: 0,
    links: [],
    ...extra,
  };
}

describe("projecten: voortgang, intern/extern en ideeën", () => {
  const list = [
    baseProject("a", "Site", { scope: "external", progress: 40, budget_cents: 300000, earned_cents: 100000 }),
    baseProject("b", "Tool", { progress: 80, idea_id: "i1" }),
    baseProject("c", "Oud", { status: "done", progress: 100, earned_cents: 50000, budget_cents: 50000 }),
    baseProject("d", "Pauze", { status: "paused", scope: "external", budget_cents: 20000 }),
  ];

  it("houdt voortgang tussen 0 en 100", () => {
    expect(clampProgress(42.6)).toBe(43);
    expect(clampProgress(-5)).toBe(0);
    expect(clampProgress(250)).toBe(100);
    expect(clampProgress("abc")).toBe(0);
  });

  it("filtert per tab; afgeronde projecten staan apart", () => {
    expect(filterProjects(list, "all").map((p) => p.id)).toEqual(["a", "b", "d"]);
    expect(filterProjects(list, "external").map((p) => p.id)).toEqual(["a", "d"]);
    expect(filterProjects(list, "internal").map((p) => p.id)).toEqual(["b"]);
    expect(filterProjects(list, "done").map((p) => p.id)).toEqual(["c"]);
    expect(parseView("hack")).toBe("all");
  });

  it("rekent de cijfers bovenaan uit", () => {
    expect(projectStats(list)).toEqual({
      active: 2,
      averageProgress: 60,
      earnedCents: 150000,
      pipelineCents: 200000 + 20000,
      internal: 1,
      external: 2,
      done: 1,
    });
  });

  it("toont ideeën zonder project als voorgestelde projecten", () => {
    const ideas = [
      { id: "i1", status: "new", created_at: "2026-11-01" },
      { id: "i2", status: "developed", created_at: "2026-11-03" },
      { id: "i3", status: "dropped", created_at: "2026-11-04" },
      { id: "i4", status: "new", created_at: "2026-11-05" },
    ];
    expect(suggestedIdeas(ideas, list).map((i) => i.id)).toEqual(["i4", "i2"]);
  });

  it("zegt hoeveel dagen tot de deadline", () => {
    expect(deadlineLabel(null, "2026-12-02")).toBeNull();
    expect(deadlineLabel("2026-12-02", "2026-12-02")).toEqual({ text: "deadline vandaag", late: false });
    expect(deadlineLabel("2026-12-07", "2026-12-02")).toEqual({ text: "nog 5 dagen", late: false });
    expect(deadlineLabel("2026-12-01", "2026-12-02")).toEqual({ text: "1 dag te laat", late: true });
  });

  it("valideert projectdetails en inkomsten", () => {
    const id = "6f1c1b7e-2d4a-4c1e-9f3a-1b2c3d4e5f60";
    const ok = projectDetailsSchema.parse({
      id, description: "  ", scope: "external", status: "active", client: "Bakkerij", budget: "2.500,00", deadline: "",
    });
    expect(ok).toEqual({ id, description: null, scope: "external", status: "active", client: "Bakkerij", budget: 250000, deadline: null });
    expect(projectDetailsSchema.safeParse({ ...ok, budget: "-5", deadline: "" }).success).toBe(false);
    expect(progressSchema.parse({ id, progress: "75" })).toEqual({ id, progress: 75 });
    expect(progressSchema.safeParse({ id, progress: 101 }).success).toBe(false);
    expect(projectIncomeSchema.parse({ projectId: id, date: "2026-12-02", amount: "750", description: "Factuur 1" }).amount).toBe(75000);
    expect(projectIncomeSchema.safeParse({ projectId: id, date: "2026-12-02", amount: "0", description: "x" }).success).toBe(false);
  });
});

describe("projecten zoeken", () => {
  const p = (name: string, created: string, extra: Partial<{ client: string | null; description: string | null; deadline: string | null }> = {}) => ({
    name,
    client: null,
    description: null,
    deadline: null,
    created_at: created,
    ...extra,
  });
  const list = [
    p("Dalfon website", "2026-12-02T10:00:00Z", { client: "Acme" }),
    p("AI Clipper", "2026-11-15T08:00:00Z", { deadline: "2027-01-31" }),
    p("Oude app", "2025-03-01T08:00:00Z", { description: "website voor bakker" }),
  ];
  const names = (q: string) => searchProjects(list, q).map((x) => x.name);

  it("zoekt op naam, klant en omschrijving, zonder hoofdletters", () => {
    expect(names("")).toHaveLength(3);
    expect(names("WEBSITE")).toEqual(["Dalfon website", "Oude app"]);
    expect(names("acme")).toEqual(["Dalfon website"]);
    expect(names("dalfon website")).toEqual(["Dalfon website"]);
  });

  it("zoekt op datum: jaar, maand, dag, maandnaam en deadline", () => {
    expect(names("2025")).toEqual(["Oude app"]);
    expect(names("2026-11")).toEqual(["AI Clipper"]);
    expect(names("02-12-2026")).toEqual(["Dalfon website"]);
    expect(names("12/2026")).toEqual(["Dalfon website"]);
    expect(names("2/12")).toEqual(["Dalfon website"]);
    expect(names("november")).toEqual(["AI Clipper"]);
    expect(names("maa")).toEqual(["Oude app"]);
    expect(names("2027-01")).toEqual(["AI Clipper"]);
  });

  it("leest datums streng", () => {
    expect(dateTerm("2026-13")).toBeNull();
    expect(dateTerm("ab")).toBeNull();
    expect(dateTerm("dec")).toEqual({ month: "-12-" });
  });
});

describe("projecten samenvoegen", () => {
  const base = {
    github_repo: null,
    description: null,
    client: null,
    budget_cents: null,
    deadline: null,
    idea_id: null,
    vercel_project_id: null,
    progress: 0,
    extra_vercel_ids: [] as string[],
    extra_github_repos: [] as string[],
  };
  it("versmelt alles: beide Vercel-projecten en repo's, klanten, omschrijvingen, budget", async () => {
    const { mergeProjectFields } = await import("../src/lib/projects/logic");
    const keeper = { ...base, client: "Klant A", description: "Payable", budget_cents: 50000, deadline: "2026-12-10", progress: 40, vercel_project_id: "prj_payable1", github_repo: "dav/payable" };
    const other = { ...base, client: "Klant B", description: "QR code", budget_cents: 20000, deadline: "2027-01-05", vercel_project_id: "prj_qrcode12", github_repo: "dav/qr", extra_vercel_ids: ["prj_payable1", "prj_qrextra1"], progress: 70 };
    expect(mergeProjectFields(keeper, [other])).toEqual({
      ...base,
      github_repo: "dav/payable",
      extra_github_repos: ["dav/qr"],
      vercel_project_id: "prj_payable1",
      extra_vercel_ids: ["prj_qrcode12", "prj_qrextra1"],
      client: "Klant A, Klant B",
      description: "Payable\n\nQR code",
      budget_cents: 70000,
      deadline: "2027-01-05",
      progress: 70,
    });
  });
  it("verplaatst links zonder dubbele URL's", async () => {
    const { linksToMove } = await import("../src/lib/projects/logic");
    const r = linksToMove([{ id: "a", url: "https://x.be/" }], [{ id: "b", url: "https://X.be" }, { id: "c", url: "https://y.be" }]);
    expect(r.move.map((l) => l.id)).toEqual(["c"]);
    expect(r.duplicate.map((l) => l.id)).toEqual(["b"]);
  });
  it("schema: minstens twee verschillende projecten", async () => {
    const { mergeProjectsSchema } = await import("../src/lib/projects/schema");
    const a = "11111111-1111-4111-8111-111111111111";
    const b = "22222222-2222-4222-8222-222222222222";
    expect(mergeProjectsSchema.safeParse({ keepId: a, otherIds: [b], newName: "" }).success).toBe(true);
    expect(mergeProjectsSchema.safeParse({ keepId: a, otherIds: [], newName: "" }).success).toBe(false);
    expect(mergeProjectsSchema.safeParse({ keepId: a, otherIds: [a], newName: "" }).success).toBe(false);
  });
});

describe("versmelten: nieuwe naam", () => {
  it("lege naam of geldige nieuwe naam", async () => {
    const { mergeProjectsSchema } = await import("../src/lib/projects/schema");
    const a = "11111111-1111-4111-8111-111111111111";
    const b = "22222222-2222-4222-8222-222222222222";
    expect(mergeProjectsSchema.safeParse({ keepId: a, otherIds: [b], newName: "Payable QR" }).success).toBe(true);
    expect(mergeProjectsSchema.safeParse({ keepId: a, otherIds: [b], newName: "x".repeat(61) }).success).toBe(false);
  });
});

describe("verwijderd project: geld blijft zichtbaar", () => {
  it("toont de bewaarde projectnaam als het project niet meer bestaat", async () => {
    const { incomeByProject } = await import("../src/lib/overview/logic");
    const r = incomeByProject(
      [{ entry_date: "2026-12-01", amount_cents: 5000, project_id: "weg", project_name: "QR code systeem" }],
      [],
      "2026-12-01",
      "2026-12-31",
    );
    expect(r[0]?.name).toBe("QR code systeem");
  });
});

describe("portfolio", () => {
  it("alleen afgeronde externe projecten, laatst afgerond eerst", async () => {
    const { portfolioProjects } = await import("../src/lib/projects/logic");
    const list = [
      baseProject("a", "Intern klaar", { status: "done", scope: "internal" }),
      baseProject("b", "Extern bezig", { status: "active", scope: "external" }),
      baseProject("c", "Oud", { status: "done", scope: "external", finished_on: "2026-05-01" }),
      baseProject("d", "Nieuw", { status: "done", scope: "external", finished_on: "2026-11-20" }),
    ];
    expect(portfolioProjects(list).map((p) => p.id)).toEqual(["d", "c"]);
  });

  it("maakt een nette uitleg uit de projectgegevens", async () => {
    const { portfolioTemplate, portfolioPeriod } = await import("../src/lib/projects/logic");
    const p = baseProject("x", "Payable", {
      client: "Bakkerij Jan",
      description: "QR-betalingen aan de toog\n\nMet live overzicht",
      created_at: "2026-03-04T10:00:00Z",
      finished_on: "2026-06-30",
      github_repo: "dav/payable",
      links: [
        { id: "l", project_id: "x", label: "Site", url: "https://payable.be/", kind: "website", sort_order: 0, last_state: null, last_status: null, last_checked_at: null, last_ok_at: null },
      ],
    });
    expect(portfolioPeriod(p)).toBe("maart 2026 – juni 2026");
    expect(portfolioTemplate(p)).toBe(
      "Payable is een project dat ik voor Bakkerij Jan heb gebouwd en opgeleverd (maart 2026 – juni 2026). QR-betalingen aan de toog. Met live overzicht. Het project staat live op payable.be. Van ontwerp tot oplevering zelf ontwikkeld, met de code beheerd in GitHub.",
    );
  });

  it("voorbeeldbeeld alleen voor https-sites", async () => {
    const { sitePreviewUrl } = await import("../src/lib/projects/preview");
    expect(sitePreviewUrl("https://payable.be/")).toBe("https://s0.wp.com/mshots/v1/https%3A%2F%2Fpayable.be%2F?w=1200&h=750");
    expect(sitePreviewUrl("http://x.be")).toBeNull();
    expect(sitePreviewUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("menu: Portfolio", () => {
  it("Portfolio staat in het menu en alleen dat item is actief op de portfoliopagina", async () => {
    const { isActiveRoute, NAV_ITEMS } = await import("../src/components/nav");
    expect(NAV_ITEMS.some((i) => i.href === "/projecten/portfolio")).toBe(true);
    expect(isActiveRoute("/projecten/portfolio", "/projecten/portfolio")).toBe(true);
    expect(isActiveRoute("/projecten/portfolio", "/projecten")).toBe(false);
    expect(isActiveRoute("/projecten", "/projecten")).toBe(true);
  });
});
