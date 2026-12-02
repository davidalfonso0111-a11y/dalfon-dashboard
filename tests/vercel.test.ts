import { describe, expect, it } from "vitest";
import {
  deployStats,
  isVercelProjectId,
  parseDeployments,
  parseProjectList,
  safeHostUrl,
  toVercelProject,
  unlinkedProjects,
  dashboardName,
} from "@/lib/vercel/rules";
import { setVercelSchema } from "@/lib/projects/schema";

const raw = {
  id: "prj_abc123XYZ789",
  name: "dalfon-dashboard",
  framework: "nextjs",
  updatedAt: Date.UTC(2026, 11, 2, 15, 0),
  link: { type: "github", org: "davidalfonso0111-a11y", repo: "dalfon-dashboard" },
  targets: { production: { alias: ["dalfon-dashboard.vercel.app", "dashboard.dalfon.digital"], url: "dalfon-dashboard-abc.vercel.app" } },
};

describe("Vercel: projecten lezen", () => {
  it("haalt naam, repo en het eigen domein uit een project", () => {
    expect(toVercelProject(raw)).toEqual({
      id: "prj_abc123XYZ789",
      name: "dalfon-dashboard",
      framework: "nextjs",
      repo: "davidalfonso0111-a11y/dalfon-dashboard",
      productionUrl: "https://dashboard.dalfon.digital",
      domains: ["https://dashboard.dalfon.digital", "https://dalfon-dashboard.vercel.app"],
      updatedAt: "2026-12-02T15:00:00.000Z",
    });
  });

  it("valt terug op de vercel.app-alias of de productie-URL", () => {
    expect(toVercelProject({ ...raw, targets: { production: { alias: ["x.vercel.app"] } } })?.productionUrl).toBe("https://x.vercel.app");
    expect(toVercelProject({ ...raw, targets: { production: { url: "y-123.vercel.app" } } })?.productionUrl).toBe("https://y-123.vercel.app");
    expect(toVercelProject({ ...raw, targets: null })?.productionUrl).toBeNull();
  });

  it("weigert rare of gevaarlijke waarden", () => {
    expect(toVercelProject({ ...raw, id: "../../etc" })).toBeNull();
    expect(toVercelProject({ ...raw, link: { type: "github", org: "a/b", repo: "c" } })?.repo).toBeNull();
    expect(safeHostUrl("javascript:alert(1)")).toBeNull();
    expect(safeHostUrl("evil.com/path?x")).toBeNull();
    expect(safeHostUrl("Site.Vercel.app")).toBe("https://site.vercel.app");
    expect(parseProjectList({ nope: [] })).toBeNull();
    expect(parseProjectList({ projects: [raw, { id: "x" }, { ...raw, id: "prj_aaaaaaaa", name: "alpha" }] })?.map((p) => p.name)).toEqual([
      "alpha",
      "dalfon-dashboard",
    ]);
  });

  it("controleert project-ID's", () => {
    expect(isVercelProjectId("prj_abc123XYZ789")).toBe(true);
    expect(isVercelProjectId("prj_")).toBe(false);
    expect(isVercelProjectId("team_abc123")).toBe(false);
    expect(setVercelSchema.safeParse({ id: "1d1f8c7e-5c5b-4f5e-9a3c-2b1a0f9e8d7c", vercelId: "" }).data?.vercelId).toBeNull();
    expect(setVercelSchema.safeParse({ id: "1d1f8c7e-5c5b-4f5e-9a3c-2b1a0f9e8d7c", vercelId: "prj_x;drop" }).success).toBe(false);
  });

  it("toont alleen projecten die nog niet gekoppeld zijn, en kort lange namen in", () => {
    const list = parseProjectList({ projects: [raw, { ...raw, id: "prj_bbbbbbbb", name: "beta" }] })!;
    expect(unlinkedProjects(list, ["prj_abc123XYZ789", null]).map((p) => p.name)).toEqual(["beta"]);
    expect(dashboardName("x".repeat(80))).toHaveLength(60);
  });
});

describe("Vercel: deploys", () => {
  const now = new Date(Date.UTC(2026, 11, 2, 16, 0));
  const dep = (uid: string, state: string, daysAgo: number, target: string | null = "production") => ({
    uid,
    url: `${uid.slice(4)}.vercel.app`,
    state,
    created: now.getTime() - daysAgo * 86_400_000,
    target,
    meta: { githubCommitMessage: "Fix knop\n\nmeer uitleg", githubCommitRef: "main" },
  });

  it("leest deploys, nieuwste eerst, en negeert onbekende statussen", () => {
    const list = parseDeployments({
      deployments: [dep("dpl_old111111", "READY", 3), dep("dpl_new222222", "ERROR", 0, null), dep("dpl_bad333333", "WEIRD", 1), { uid: "x" }],
    })!;
    expect(list.map((d) => d.id)).toEqual(["dpl_new222222", "dpl_old111111"]);
    expect(list[0]).toMatchObject({ state: "ERROR", production: false, commitMessage: "Fix knop", branch: "main" });
  });

  it("telt deploys van de laatste 30 dagen", () => {
    const list = parseDeployments({
      deployments: [dep("dpl_a1111111", "READY", 1), dep("dpl_b2222222", "ERROR", 2, "preview"), dep("dpl_c3333333", "READY", 40)],
    })!;
    expect(deployStats(list, now)).toEqual({ total: 2, ready: 1, failed: 1, production: 1 });
  });
});
