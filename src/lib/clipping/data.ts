import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { LedgerEntry } from "@/lib/ledger/logic";
import { PLATFORMS, type Campaign, type Clip, type Platform } from "./logic";

export type ClippingData = { campaigns: Campaign[]; clips: Clip[]; payouts: LedgerEntry[] };

/** Campagnes, clips en de clipping-regels uit de boekhouding. Faalt zichtbaar, nooit stil. */
export async function loadClipping(): Promise<LoadResult<ClippingData>> {
  const user = await requireFeature("clipping");
  const supabase = await createClient();
  const [campaigns, clips, payouts] = await Promise.all([
    supabase
      .from("clip_campaigns")
      .select("id, name, rate_cents, budget_cents, status, url, note, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(500),
    supabase
      .from("clips")
      .select("id, campaign_id, platform, title, url, posted_on, views, likes, comments, shares")
      .eq("user_id", user.id)
      .order("posted_on", { ascending: false })
      .limit(5000),
    supabase
      .from("ledger_entries")
      .select("id, entry_month, entry_date, amount_cents, category, source, project_id, description, created_at")
      .eq("user_id", user.id)
      .eq("source", "clipping")
      .order("entry_date", { ascending: false })
      .limit(2000),
  ]);
  if (campaigns.error || clips.error || payouts.error) {
    console.error("AI Clipper laden mislukt", {
      campaigns: campaigns.error?.code,
      clips: clips.error?.code,
      payouts: payouts.error?.code,
    });
    return { ok: false };
  }
  return {
    ok: true,
    data: {
      campaigns: (campaigns.data ?? []).map((c) => ({
        ...c,
        rate_cents: c.rate_cents === null ? null : Number(c.rate_cents),
        budget_cents: c.budget_cents === null ? null : Number(c.budget_cents),
        status: c.status === "ended" ? "ended" : "active",
      })) as Campaign[],
      clips: (clips.data ?? []).map((c) => ({
        ...c,
        platform: ((PLATFORMS as readonly string[]).includes(c.platform) ? c.platform : "other") as Platform,
        views: Number(c.views),
        likes: Number(c.likes),
        comments: Number(c.comments),
        shares: Number(c.shares),
      })) as Clip[],
      payouts: (payouts.data ?? []).map((r) => ({ ...r, amount_cents: Number(r.amount_cents) })) as LedgerEntry[],
    },
  };
}
