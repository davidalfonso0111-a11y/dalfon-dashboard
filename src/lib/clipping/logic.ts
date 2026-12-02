/** AI Clipper: pure rekenregels voor clips en campagnes (testbaar, zonder database). */

export const PLATFORMS = ["tiktok", "instagram", "youtube", "other"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const PLATFORM_LABEL: Record<Platform, string> = {
  tiktok: "TikTok",
  instagram: "Instagram",
  youtube: "YouTube Shorts",
  other: "Ander",
};

/** Vaste kleur per platform (reeksvolgorde uit de grafiekkleuren). */
export const PLATFORM_COLOR: Record<Platform, { bg: string; fill: string }> = {
  tiktok: { bg: "bg-chart-1", fill: "fill-chart-1" },
  instagram: { bg: "bg-chart-2", fill: "fill-chart-2" },
  youtube: { bg: "bg-chart-3", fill: "fill-chart-3" },
  other: { bg: "bg-chart-4", fill: "fill-chart-4" },
};

export const CAMPAIGN_STATUSES = ["active", "ended"] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];
export const CAMPAIGN_STATUS_LABEL: Record<CampaignStatus, string> = { active: "Loopt", ended: "Afgelopen" };

export type Campaign = {
  id: string;
  name: string;
  /** Vergoeding per 1.000 views in eurocent. */
  rate_cents: number | null;
  budget_cents: number | null;
  status: CampaignStatus;
  url: string | null;
  note: string | null;
  created_at: string;
};

export type Clip = {
  id: string;
  campaign_id: string | null;
  platform: Platform;
  title: string;
  url: string | null;
  posted_on: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
};

/** Geschatte verdiensten in eurocent: views / 1000 × tarief. */
export function estimatedCents(views: number, rateCents: number | null): number {
  if (!rateCents) return 0;
  return Math.round((views / 1000) * rateCents);
}

export type ClipStats = {
  clips: number;
  views: number;
  viewsThisMonth: number;
  clipsThisMonth: number;
  /** (likes + reacties + shares) / views, in procent met 1 decimaal. */
  engagementPct: number;
  /** Gemiddelde views per clip. */
  avgViews: number;
};

export function clipStats(clips: Clip[], today: string): ClipStats {
  const month = today.slice(0, 7);
  const views = clips.reduce((s, c) => s + c.views, 0);
  const interactions = clips.reduce((s, c) => s + c.likes + c.comments + c.shares, 0);
  const thisMonth = clips.filter((c) => c.posted_on.slice(0, 7) === month);
  return {
    clips: clips.length,
    views,
    viewsThisMonth: thisMonth.reduce((s, c) => s + c.views, 0),
    clipsThisMonth: thisMonth.length,
    engagementPct: views ? Math.round((interactions / views) * 1000) / 10 : 0,
    avgViews: clips.length ? Math.round(views / clips.length) : 0,
  };
}

export function viewsByPlatform(clips: Clip[]): { platform: Platform; views: number; clips: number }[] {
  return PLATFORMS.map((platform) => {
    const list = clips.filter((c) => c.platform === platform);
    return { platform, views: list.reduce((s, c) => s + c.views, 0), clips: list.length };
  }).filter((p) => p.clips > 0);
}

/** Maandag van de week van een datum (YYYY-MM-DD). */
export function weekStart(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7; // maandag = 0
  d.setUTCDate(d.getUTCDate() - day);
  return d.toISOString().slice(0, 10);
}

/** Views per week (op postdatum) en per platform, de laatste `weeks` weken tot en met vandaag. */
export function weeklyViews(clips: Clip[], today: string, weeks = 12): { week: string; values: Record<Platform, number> }[] {
  const last = weekStart(today);
  const list: string[] = [];
  const d = new Date(`${last}T00:00:00Z`);
  for (let i = 0; i < weeks; i++) {
    list.unshift(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() - 7);
  }
  return list.map((week) => {
    const values = { tiktok: 0, instagram: 0, youtube: 0, other: 0 } as Record<Platform, number>;
    for (const c of clips) if (weekStart(c.posted_on) === week) values[c.platform] += c.views;
    return { week, values };
  });
}

export type CampaignSummary = Campaign & { clips: number; views: number; estimatedCents: number; budgetUsedPct: number | null };

export function summarizeCampaigns(campaigns: Campaign[], clips: Clip[]): CampaignSummary[] {
  return campaigns
    .map((c) => {
      const list = clips.filter((x) => x.campaign_id === c.id);
      const views = list.reduce((s, x) => s + x.views, 0);
      const est = estimatedCents(views, c.rate_cents);
      return {
        ...c,
        clips: list.length,
        views,
        estimatedCents: est,
        budgetUsedPct: c.budget_cents ? Math.min(100, Math.round((est / c.budget_cents) * 100)) : null,
      };
    })
    .sort((a, b) => (a.status === b.status ? b.views - a.views : a.status === "active" ? -1 : 1));
}

/** Totale geschatte verdiensten over alle campagnes. */
export function totalEstimated(summaries: CampaignSummary[]): number {
  return summaries.reduce((s, c) => s + c.estimatedCents, 0);
}

/** Beste clips eerst (meeste views). */
export function topClips(clips: Clip[], count = 5): Clip[] {
  return [...clips].sort((a, b) => b.views - a.views).slice(0, count);
}
