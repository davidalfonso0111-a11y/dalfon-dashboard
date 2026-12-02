"use server";

import { revalidatePath } from "next/cache";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { monthOf } from "@/lib/ledger/logic";
import { campaignFields, clipFields, clippingId, payoutFields } from "@/lib/clipping/schema";
import type { ActionResult } from "@/lib/result";

/** AI Clipper: alleen jouw eigen campagnes, clips en uitbetalingen. Gebruiker → invoer → eigen rijen. */

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";
const DELETE_FAILED = "Verwijderen mislukt. Probeer het opnieuw.";

function refresh() {
  // Bedragen tellen overal mee: alle pagina's meteen opnieuw rekenen.
  revalidatePath("/", "layout");
}

function firstIssue(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? SAVE_FAILED;
}

function campaignInput(fd: FormData) {
  return campaignFields.safeParse({
    name: fd.get("name") ?? "",
    rate: fd.get("rate") ?? "",
    budget: fd.get("budget") ?? "",
    status: fd.get("status") ?? "active",
    url: fd.get("url") ?? "",
    note: fd.get("note") ?? "",
  });
}

function campaignRow(d: NonNullable<ReturnType<typeof campaignInput>["data"]>) {
  return { name: d.name, rate_cents: d.rate, budget_cents: d.budget, status: d.status, url: d.url, note: d.note };
}

export async function createCampaign(fd: FormData): Promise<ActionResult> {
  const user = await requireFeature("clipping");
  const parsed = campaignInput(fd);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("clip_campaigns").insert({ user_id: user.id, ...campaignRow(parsed.data) });
  if (error) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}

export async function updateCampaign(fd: FormData): Promise<ActionResult> {
  const user = await requireFeature("clipping");
  const id = clippingId.safeParse(fd.get("id"));
  const parsed = campaignInput(fd);
  if (!id.success) return { ok: false, error: "Onbekende campagne." };
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clip_campaigns")
    .update(campaignRow(parsed.data))
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}

export async function deleteCampaign(id: string): Promise<ActionResult> {
  const user = await requireFeature("clipping");
  const parsed = clippingId.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Onbekende campagne." };
  const supabase = await createClient();
  const { error } = await supabase.from("clip_campaigns").delete().eq("id", parsed.data).eq("user_id", user.id);
  if (error) return { ok: false, error: DELETE_FAILED };
  refresh();
  return { ok: true };
}

function clipInput(fd: FormData) {
  return clipFields.safeParse({
    title: fd.get("title") ?? "",
    platform: fd.get("platform") ?? "",
    campaignId: fd.get("campaignId") ?? "",
    url: fd.get("url") ?? "",
    postedOn: fd.get("postedOn") ?? "",
    views: fd.get("views") ?? "",
    likes: fd.get("likes") ?? "",
    comments: fd.get("comments") ?? "",
    shares: fd.get("shares") ?? "",
  });
}

function clipRow(d: NonNullable<ReturnType<typeof clipInput>["data"]>) {
  return {
    title: d.title,
    platform: d.platform,
    campaign_id: d.campaignId,
    url: d.url,
    posted_on: d.postedOn,
    views: d.views,
    likes: d.likes,
    comments: d.comments,
    shares: d.shares,
  };
}

/** Controleert dat een gekozen campagne echt van jou is. */
async function ownsCampaign(supabase: Awaited<ReturnType<typeof createClient>>, userId: string, id: string | null) {
  if (!id) return true;
  const { data } = await supabase.from("clip_campaigns").select("id").eq("id", id).eq("user_id", userId).maybeSingle();
  return Boolean(data);
}

export async function createClip(fd: FormData): Promise<ActionResult> {
  const user = await requireFeature("clipping");
  const parsed = clipInput(fd);
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  if (!(await ownsCampaign(supabase, user.id, parsed.data.campaignId))) return { ok: false, error: "Onbekende campagne." };
  const { error } = await supabase.from("clips").insert({ user_id: user.id, ...clipRow(parsed.data) });
  if (error) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}

export async function updateClip(fd: FormData): Promise<ActionResult> {
  const user = await requireFeature("clipping");
  const id = clippingId.safeParse(fd.get("id"));
  const parsed = clipInput(fd);
  if (!id.success) return { ok: false, error: "Onbekende clip." };
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  if (!(await ownsCampaign(supabase, user.id, parsed.data.campaignId))) return { ok: false, error: "Onbekende campagne." };
  const { data, error } = await supabase
    .from("clips")
    .update(clipRow(parsed.data))
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}

export async function deleteClip(id: string): Promise<ActionResult> {
  const user = await requireFeature("clipping");
  const parsed = clippingId.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Onbekende clip." };
  const supabase = await createClient();
  const { error } = await supabase.from("clips").delete().eq("id", parsed.data).eq("user_id", user.id);
  if (error) return { ok: false, error: DELETE_FAILED };
  refresh();
  return { ok: true };
}

/** Uitbetaling ontvangen: komt in de Boekhouding met bron Clipping. */
export async function addClippingPayout(fd: FormData): Promise<ActionResult> {
  const user = await requireFeature("clipping");
  const parsed = payoutFields.safeParse({
    date: fd.get("date") ?? "",
    amount: fd.get("amount") ?? "",
    description: fd.get("description") ?? "",
  });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("ledger_entries").insert({
    user_id: user.id,
    entry_date: parsed.data.date,
    entry_month: monthOf(parsed.data.date),
    amount_cents: parsed.data.amount,
    category: "clipping_payout",
    source: "clipping",
    description: parsed.data.description,
  });
  if (error) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}
