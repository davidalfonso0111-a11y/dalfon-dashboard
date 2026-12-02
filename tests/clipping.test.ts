import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  clipStats,
  estimatedCents,
  summarizeCampaigns,
  topClips,
  viewsByPlatform,
  weekStart,
  weeklyViews,
  type Campaign,
  type Clip,
} from "@/lib/clipping/logic";
import { campaignFields, clipFields, parseCount, payoutFields } from "@/lib/clipping/schema";
import { canOpen, routeNeed } from "@/lib/auth-rules";

let n = 0;
const clip = (posted_on: string, views: number, platform: Clip["platform"] = "tiktok", campaign_id: string | null = null): Clip => ({
  id: `c${n++}`,
  campaign_id,
  platform,
  title: "x",
  url: null,
  posted_on,
  views,
  likes: Math.round(views / 10),
  comments: 0,
  shares: 0,
});

const campaign = (id: string, rate: number | null, extra: Partial<Campaign> = {}): Campaign => ({
  id,
  name: id,
  rate_cents: rate,
  budget_cents: null,
  status: "active",
  url: null,
  note: null,
  created_at: "2026-11-01T00:00:00Z",
  ...extra,
});

describe("AI Clipper: aantallen invoeren", () => {
  it("leest views zoals apps ze tonen", () => {
    expect(parseCount("15300")).toBe(15300);
    expect(parseCount("15.300")).toBe(15300);
    expect(parseCount("15,3k")).toBe(15300);
    expect(parseCount("1,2M")).toBe(1_200_000);
    expect(parseCount("2.5K")).toBe(2500);
    expect(parseCount("")).toBe(0);
    expect(parseCount("-5")).toBe("invalid");
    expect(parseCount("12,5")).toBe("invalid");
    expect(parseCount("veel")).toBe("invalid");
  });

  it("valideert een clip, campagne en uitbetaling", () => {
    const ok = clipFields.parse({
      title: " Clip ", platform: "youtube", campaignId: "", url: "", postedOn: "2026-12-01",
      views: "1,5k", likes: "", comments: "3", shares: "",
    });
    expect(ok).toMatchObject({ title: "Clip", platform: "youtube", campaignId: null, url: null, views: 1500, likes: 0, comments: 3 });
    expect(clipFields.safeParse({ ...ok, platform: "snapchat", campaignId: "", url: "", postedOn: "2026-12-01", views: "1", likes: "", comments: "", shares: "" }).success).toBe(false);
    expect(clipFields.safeParse({ title: "x", platform: "tiktok", campaignId: "", url: "http://onveilig.be", postedOn: "2026-12-01", views: "", likes: "", comments: "", shares: "" }).success).toBe(false);
    expect(campaignFields.parse({ name: "Whop", rate: "1,50", budget: "", status: "active", url: "", note: "" })).toMatchObject({ rate: 150, budget: null });
    expect(payoutFields.safeParse({ date: "2026-12-01", amount: "-5", description: "x" }).success).toBe(false);
    expect(payoutFields.parse({ date: "2026-12-01", amount: "125,40", description: "Whop" }).amount).toBe(12540);
  });
});

describe("AI Clipper: cijfers", () => {
  const clips = [
    clip("2026-12-01", 10000, "tiktok", "a"),
    clip("2026-12-02", 5000, "instagram", "a"),
    clip("2026-11-20", 20000, "youtube", "b"),
    clip("2026-10-01", 1000, "tiktok"),
  ];

  it("telt views, deze maand en engagement", () => {
    expect(clipStats(clips, "2026-12-02")).toEqual({
      clips: 4,
      views: 36000,
      viewsThisMonth: 15000,
      clipsThisMonth: 2,
      engagementPct: 10,
      avgViews: 9000,
    });
    expect(clipStats([], "2026-12-02").engagementPct).toBe(0);
  });

  it("verdeelt per platform en kiest de beste clips", () => {
    expect(viewsByPlatform(clips)).toEqual([
      { platform: "tiktok", views: 11000, clips: 2 },
      { platform: "instagram", views: 5000, clips: 1 },
      { platform: "youtube", views: 20000, clips: 1 },
    ]);
    expect(topClips(clips, 2).map((c) => c.views)).toEqual([20000, 10000]);
  });

  it("groepeert per week (maandag) over 12 weken", () => {
    expect(weekStart("2026-12-02")).toBe("2026-11-30");
    expect(weekStart("2026-11-30")).toBe("2026-11-30");
    const weeks = weeklyViews(clips, "2026-12-02", 12);
    expect(weeks).toHaveLength(12);
    expect(weeks.at(-1)).toEqual({ week: "2026-11-30", values: { tiktok: 10000, instagram: 5000, youtube: 0, other: 0 } });
    expect(weeks.at(-3)).toMatchObject({ week: "2026-11-16", values: { youtube: 20000 } });
  });

  it("schat de verdiensten per campagne met het tarief per 1.000 views", () => {
    expect(estimatedCents(15000, 150)).toBe(2250);
    expect(estimatedCents(15000, null)).toBe(0);
    const s = summarizeCampaigns([campaign("a", 150, { budget_cents: 10000 }), campaign("b", null, { status: "ended" })], clips);
    expect(s.map((c) => [c.id, c.clips, c.views, c.estimatedCents, c.budgetUsedPct])).toEqual([
      ["a", 2, 15000, 2250, 23],
      ["b", 1, 20000, 0, null],
    ]);
  });
});

describe("AI Clipper: toegang en database", () => {
  it("is een eigen functie", () => {
    expect(routeNeed("/clipping")).toBe("clipping");
    expect(canOpen({ isAdmin: false, features: ["trading"] }, "/clipping")).toBe(false);
    expect(canOpen({ isAdmin: false, features: ["clipping"] }, "/clipping")).toBe(true);
  });

  it("de migratie beschermt clips en campagnes met Row Level Security", () => {
    const sql = readFileSync(join(__dirname, "../supabase/migrations/20261202010000_dalfon_uitbreiding.sql"), "utf8");
    for (const table of ["clips", "clip_campaigns"]) {
      expect(sql).toMatch(new RegExp(`alter table public\\.${table} force row level security`));
      expect(sql).toMatch(new RegExp(`revoke all on public\\.${table} from anon`));
      for (const op of ["select", "insert", "update", "delete"]) {
        expect(sql).toMatch(new RegExp(`${table}_${op}_own[\\s\\S]{0,160}auth\\.uid\\(\\)`));
      }
    }
    expect(sql).toMatch(/'accounting', 'clipping'\]/);
  });
});
