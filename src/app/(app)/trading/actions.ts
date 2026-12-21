"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import {
  BUCKET,
  detectImage,
  imagePath,
  isOwnPath,
  MAX_IMAGE_BYTES,
  remainingSlots,
} from "@/lib/trading/image";
import { storedBreakeven } from "@/lib/trading/logic";
import {
  createTradeSchema,
  tradeId,
  tradeNote,
  tradeOutcomeSchema,
  updateTradeSchema,
} from "@/lib/trading/schema";
import { z } from "zod";

/**
 * Alle wijzigingen aan je trading-journal. Enkel jouw eigen database en jouw eigen
 * privé-map in Storage: er is geen koppeling met een broker of andere dienst.
 * Elke actie: gebruiker opnieuw controleren → invoer valideren → alleen eigen rijen.
 *
 * Afbeeldingen gaan één voor één (een eigen actie per afbeelding), zodat elk verzoek klein
 * blijft: Vercel weigert verzoeken van meer dan ongeveer 4,5 MB.
 */

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";
const DELETE_FAILED = "Verwijderen mislukt. Probeer het opnieuw.";
const IMAGE_FAILED = "De afbeelding kon niet worden opgeslagen. Gebruik een JPG, PNG of WEBP tot 3 MB.";
const TOO_MANY = "Een trade kan maximaal 6 afbeeldingen hebben.";

function refresh() {
  revalidatePath("/trading");
}

function firstIssue(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? SAVE_FAILED;
}

type Supabase = Awaited<ReturnType<typeof createClient>>;

async function removeFiles(supabase: Supabase, userId: string, paths: Array<string | null>) {
  const own = paths.filter((p): p is string => !!p && isOwnPath(p, userId));
  if (own.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET).remove(own);
  if (error) console.error("Afbeelding verwijderen mislukt", { message: error.message });
}

export async function createTrade(
  formData: FormData,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const user = await requireFeature("trading");
  const parsed = createTradeSchema.safeParse({
    date: formData.get("date") ?? "",
    pnl: formData.get("pnl") ?? "",
    note: formData.get("note") ?? "",
    outcome: formData.get("outcome"),
  });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const id = randomUUID();

  const { error } = await supabase.from("trades").insert({
    id,
    user_id: user.id,
    trade_date: parsed.data.date,
    pnl_cents: parsed.data.pnl,
    breakeven: storedBreakeven(parsed.data.pnl, parsed.data.outcome === "be"),
    note: parsed.data.note,
  });
  if (error) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true, id };
}

export async function updateTrade(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsed = updateTradeSchema.safeParse({
    id: formData.get("id") ?? "",
    pnl: formData.get("pnl") ?? "",
    note: formData.get("note") ?? "",
    outcome: formData.get("outcome"),
  });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trades")
    .update({
      pnl_cents: parsed.data.pnl,
      breakeven: storedBreakeven(parsed.data.pnl, parsed.data.outcome === "be"),
      note: parsed.data.note,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

/**
 * Bewaart alleen de notitie van een automatisch gelogde trade. Het resultaat van zo'n trade
 * staat vast; de database weigert elke andere wijziging.
 */
export async function updateAutoTradeNote(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsed = z.object({ id: tradeId, note: tradeNote }).safeParse({
    id: formData.get("id") ?? "",
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trades")
    .update({ note: parsed.data.note })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .eq("source", "auto")
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

/** Wisselt een trade van jezelf tussen BE en TP/SL (met één klik op het label). Exact 0 heeft geen keuze. */
export async function setTradeOutcome(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsed = tradeOutcomeSchema.safeParse({
    id: formData.get("id") ?? "",
    outcome: formData.get("outcome") ?? "",
  });
  if (!parsed.success) return { ok: false, error: SAVE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trades")
    .update({ breakeven: parsed.data.outcome === "be" })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .neq("pnl_cents", 0)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

/** Voegt één afbeelding toe aan een trade van jezelf (maximaal 6 per trade). */
export async function addTradeImage(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsedId = tradeId.safeParse(formData.get("tradeId") ?? "");
  if (!parsedId.success) return { ok: false, error: IMAGE_FAILED };

  const value = formData.get("image");
  if (!(value instanceof File) || value.size === 0 || value.size > MAX_IMAGE_BYTES) {
    return { ok: false, error: IMAGE_FAILED };
  }

  const supabase = await createClient();

  const { data: trade, error: tradeError } = await supabase
    .from("trades")
    .select("id")
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (tradeError || !trade) return { ok: false, error: IMAGE_FAILED };

  const { data: existing, error: countError } = await supabase
    .from("trade_images")
    .select("id, position")
    .eq("trade_id", parsedId.data)
    .eq("user_id", user.id);
  if (countError) return { ok: false, error: IMAGE_FAILED };
  if (remainingSlots(existing?.length ?? 0) === 0) return { ok: false, error: TOO_MANY };

  const bytes = new Uint8Array(await value.arrayBuffer());
  const kind = detectImage(bytes);
  if (!kind) return { ok: false, error: IMAGE_FAILED };

  const path = imagePath(user.id, parsedId.data, randomUUID(), kind.ext);
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(path, bytes, { contentType: kind.mime, upsert: false });
  if (uploadError) return { ok: false, error: IMAGE_FAILED };

  const position = (existing ?? []).reduce((max, i) => Math.max(max, i.position as number), -1) + 1;
  const { error: insertError } = await supabase.from("trade_images").insert({
    user_id: user.id,
    trade_id: parsedId.data,
    image_path: path,
    position,
  });
  if (insertError) {
    await removeFiles(supabase, user.id, [path]);
    return { ok: false, error: IMAGE_FAILED };
  }

  refresh();
  return { ok: true };
}

/** Verwijdert één afbeelding van jezelf (rij en bestand). */
export async function removeTradeImage(imageId: string): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsed = tradeId.safeParse(imageId);
  if (!parsed.success) return { ok: false, error: DELETE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("trade_images")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id, image_path");
  if (error || !data?.length) return { ok: false, error: DELETE_FAILED };

  await removeFiles(supabase, user.id, [data[0].image_path as string]);

  refresh();
  return { ok: true };
}

export async function deleteTrade(id: string): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsed = tradeId.safeParse(id);
  if (!parsed.success) return { ok: false, error: DELETE_FAILED };

  const supabase = await createClient();

  // Eerst de bestanden onthouden: de rijen verdwijnen met de trade mee.
  const { data: images } = await supabase
    .from("trade_images")
    .select("image_path")
    .eq("trade_id", parsed.data)
    .eq("user_id", user.id);

  const { data, error } = await supabase
    .from("trades")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: DELETE_FAILED };

  await removeFiles(
    supabase,
    user.id,
    (images ?? []).map((i) => i.image_path as string),
  );

  refresh();
  return { ok: true };
}
