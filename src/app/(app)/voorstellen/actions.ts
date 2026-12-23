"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import { inboxId, updateEmailSchema } from "@/lib/ai-inbox/schema";
import { SENDING_STALE_MINUTES, type InboxKind } from "@/lib/ai-inbox/logic";
import { MAIL_DAILY_LIMIT } from "@/lib/bot/logic";
import { mailConfigured, sendMail } from "@/lib/mail/send";

/**
 * Wat jij met een voorstel van de assistent doet. Alleen jij (ingelogd) maakt van een voorstel een
 * echte taak of idee, of laat een mail versturen; de bot kan dat niet. Elke actie: gebruiker opnieuw
 * controleren → invoer valideren → alleen eigen rijen.
 */

const FAILED = "Dat is niet gelukt. Probeer het opnieuw.";

function refresh() {
  revalidatePath("/voorstellen");
  revalidatePath("/taken");
  revalidatePath("/ideeen");
  revalidatePath("/");
}

export async function acceptInboxItem(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = inboxId.safeParse(id);
  if (!parsed.success) return { ok: false, error: FAILED };

  const supabase = await createClient();

  // Eerst als verwerkt markeren (alleen als hij nog nieuw is): zo ontstaat er nooit een dubbele taak
  // als je twee keer klikt. Mails gaan niet via deze actie maar via sendInboxEmail.
  const { data: claimed, error: claimError } = await supabase
    .from("ai_inbox")
    .update({ status: "accepted", processed_at: new Date().toISOString() })
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .eq("status", "new")
    .in("kind", ["task", "idea", "note"])
    .select("id, kind, title, body, due_date");
  if (claimError || !claimed?.length) return { ok: false, error: FAILED };

  const item = claimed[0] as { kind: InboxKind; title: string; body: string | null; due_date: string | null };

  let insertError: unknown = null;
  if (item.kind === "task") {
    const { error } = await supabase.from("tasks").insert({
      user_id: user.id,
      title: item.title.slice(0, 200),
      due_date: item.due_date,
    });
    insertError = error;
  } else if (item.kind === "idea") {
    const { error } = await supabase.from("ideas").insert({
      user_id: user.id,
      title: item.title.slice(0, 120),
      body: item.body,
      status: "new",
    });
    insertError = error;
  }

  if (insertError) {
    // Terugzetten, zodat je het opnieuw kunt proberen.
    await supabase
      .from("ai_inbox")
      .update({ status: "new", processed_at: null })
      .eq("id", parsed.data)
      .eq("user_id", user.id);
    return { ok: false, error: FAILED };
  }

  refresh();
  return { ok: true };
}

export async function dismissInboxItem(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = inboxId.safeParse(id);
  if (!parsed.success) return { ok: false, error: FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_inbox")
    .update({ status: "dismissed", processed_at: new Date().toISOString() })
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .in("status", ["new", "failed"])
    .select("id");
  if (error || !data?.length) return { ok: false, error: FAILED };

  refresh();
  return { ok: true };
}

export async function deleteInboxItem(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = inboxId.safeParse(id);
  if (!parsed.success) return { ok: false, error: FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_inbox")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .in("status", ["accepted", "dismissed", "sent"])
    .select("id");
  if (error || !data?.length) return { ok: false, error: FAILED };

  refresh();
  return { ok: true };
}

/** Ontvanger, onderwerp of tekst van een mailconcept aanpassen, zolang het nog niet is verstuurd. */
export async function updateInboxEmail(formData: FormData): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = updateEmailSchema.safeParse({
    id: formData.get("id") ?? "",
    to: formData.get("to") ?? "",
    subject: formData.get("subject") ?? "",
    text: formData.get("text") ?? "",
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_inbox")
    .update({ to_address: parsed.data.to, title: parsed.data.subject, body: parsed.data.text })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .eq("kind", "email")
    .in("status", ["new", "failed"])
    .select("id");
  if (error || !data?.length) return { ok: false, error: FAILED };

  refresh();
  return { ok: true };
}

/**
 * Verstuurt een mailconcept via je eigen n8n. Alleen jouw klik doet dit.
 * Volgorde: (1) mailkoppeling aanwezig? (2) niet te veel mails vandaag? (3) mail als "bezig" markeren, alleen als hij
 * nog niet bezig of verzonden is (dubbelklik = geen tweede mail), (4) versturen, (5) pas dan als verzonden markeren.
 */
export async function sendInboxEmail(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = inboxId.safeParse(id);
  if (!parsed.success) return { ok: false, error: FAILED };

  if (!mailConfigured()) {
    return { ok: false, error: "De mailkoppeling is nog niet ingesteld (mailadres-webhook en sleutel in Vercel, zie README)." };
  }

  const supabase = await createClient();
  const now = new Date();

  const dayAgo = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from("ai_inbox")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id)
    .eq("kind", "email")
    .eq("status", "sent")
    .gte("sent_at", dayAgo);
  if (countError) return { ok: false, error: FAILED };
  if ((count ?? 0) >= MAIL_DAILY_LIMIT) {
    return { ok: false, error: `Je hebt het maximum van ${MAIL_DAILY_LIMIT} mails per 24 uur bereikt.` };
  }

  const staleBefore = new Date(now.getTime() - SENDING_STALE_MINUTES * 60_000).toISOString();
  const { data: claimed, error: claimError } = await supabase
    .from("ai_inbox")
    .update({ status: "sending", processed_at: now.toISOString(), send_error: null })
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .eq("kind", "email")
    .or(`status.in.(new,failed),and(status.eq.sending,processed_at.lt.${staleBefore})`)
    .select("id, to_address, title, body");
  if (claimError || !claimed?.length) {
    return { ok: false, error: "Deze mail wordt al verstuurd of is al verzonden." };
  }

  const mail = claimed[0] as { to_address: string; title: string; body: string };
  const result = await sendMail({ to: mail.to_address, subject: mail.title, text: mail.body });

  if (result.ok) {
    const { error } = await supabase
      .from("ai_inbox")
      .update({ status: "sent", sent_at: new Date().toISOString(), processed_at: new Date().toISOString(), send_error: null })
      .eq("id", parsed.data)
      .eq("user_id", user.id);
    refresh();
    // De mail is wél weg; lukt alleen het bijwerken niet, meld dat dan eerlijk.
    return error ? { ok: false, error: "De mail is verstuurd, maar de status kon niet worden bijgewerkt. Verstuur hem niet opnieuw." } : { ok: true };
  }

  await supabase
    .from("ai_inbox")
    .update({ status: "failed", processed_at: new Date().toISOString(), send_error: result.error.slice(0, 300) })
    .eq("id", parsed.data)
    .eq("user_id", user.id);
  refresh();
  return { ok: false, error: result.error };
}
