"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdmin, requireFeature } from "@/lib/auth";
import { startIng } from "@/lib/enablebanking/client";
import { createClient } from "@/lib/supabase/server";
import { ledgerFields, ledgerId } from "@/lib/ledger/schema";
import { CATEGORIES, PAID_WITH, monthOf, normalizeCategory } from "@/lib/ledger/logic";
import type { ActionResult } from "@/lib/result";

/** Boekhouding: alleen jouw eigen regels. Gebruiker controleren → invoer valideren → alleen eigen rijen. */

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";

function refresh() {
  // Bedragen tellen overal mee: alle pagina's meteen opnieuw rekenen.
  revalidatePath("/", "layout");
}

function parse(formData: FormData) {
  return ledgerFields.safeParse({
    date: formData.get("date") ?? "",
    amount: formData.get("amount") ?? "",
    category: formData.get("category") ?? "",
    source: formData.get("source") ?? "trading",
    projectId: formData.get("projectId") ?? "",
    description: formData.get("description") ?? "",
    client: formData.get("client") ?? "",
    paidWith: formData.get("paidWith") ?? "",
    bankRef: formData.get("bankRef") ?? "",
  });
}

function row(data: ReturnType<typeof parse> & { success: true }, formData: FormData) {
  return {
    // Deze kolommen alleen meesturen als het formulier ze heeft (dus als de SQL uitgevoerd is).
    ...(formData.has("paidWith") ? { paid_with: data.data.paidWith } : {}),
    ...(formData.has("client") ? { client: data.data.amount > 0 && data.data.source === "projects" ? data.data.client : null } : {}),
    ...(data.data.bankRef ? { bank_ref: data.data.bankRef } : {}),
    entry_month: monthOf(data.data.date),
    entry_date: data.data.date,
    project_id: data.data.projectId,
    amount_cents: data.data.amount,
    // Inkomsten krijgen de naam van hun bron: "Payouts" alleen bij trading.
    category: normalizeCategory(data.data.category, data.data.source, data.data.amount),
    source: data.data.source,
    description: data.data.description,
  };
}

export async function createLedgerEntry(formData: FormData): Promise<ActionResult & { id?: string }> {
  const user = await requireFeature("accounting");
  const parsed = parse(formData);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase.from("ledger_entries").insert({ user_id: user.id, ...row(parsed, formData) }).select("id").single();
  if (error?.code === "23505") return { ok: false, error: "Deze bankbetaling is al geboekt." };
  if (error) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true, id: String(data.id) };
}

export async function updateLedgerEntry(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const id = ledgerId.safeParse(formData.get("id"));
  const parsed = parse(formData);
  if (!id.success) return { ok: false, error: "Onbekende regel." };
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ledger_entries")
    .update(row(parsed, formData))
    .eq("id", id.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}

const RECEIPT_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const MAX_RECEIPT_BYTES = 3_500_000;

/** Foto (of pdf) van een bon bij een bestaande regel: privébucket + rij in receipts. */
export async function addReceipt(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const id = ledgerId.safeParse(formData.get("id"));
  const file = formData.get("file");
  if (!id.success) return { ok: false, error: "Onbekende regel." };
  if (!(file instanceof File) || !RECEIPT_TYPES[file.type]) return { ok: false, error: "Kies een foto (JPG, PNG, WebP) of een pdf." };
  if (file.size > MAX_RECEIPT_BYTES) return { ok: false, error: "Bestand is te groot (maximaal 3,5 MB)." };

  const supabase = await createClient();
  const entry = await supabase
    .from("ledger_entries")
    .select("id, description, entry_date, amount_cents, category, paid_with")
    .eq("id", id.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (entry.error || !entry.data) return { ok: false, error: SAVE_FAILED };

  const receiptId = crypto.randomUUID();
  const path = `${user.id}/${receiptId}.${RECEIPT_TYPES[file.type]}`;
  const upload = await supabase.storage.from("receipts").upload(path, file, { contentType: file.type });
  if (upload.error) return { ok: false, error: SAVE_FAILED };
  const { error } = await supabase.from("receipts").insert({
    id: receiptId,
    user_id: user.id,
    ledger_entry_id: entry.data.id,
    image_path: path,
    merchant: entry.data.description.slice(0, 80),
    receipt_date: entry.data.entry_date,
    total_cents: Math.abs(Number(entry.data.amount_cents)),
    category: entry.data.category,
    paid_with: entry.data.paid_with,
  });
  if (error) {
    await supabase.storage.from("receipts").remove([path]);
    return { ok: false, error: SAVE_FAILED };
  }
  refresh();
  return { ok: true };
}

/** "Even nakijken": een bon waar Eunice over twijfelde alsnog boeken. */
export async function confirmReceipt(id: string, paidWith: string): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const parsed = ledgerId.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Onbekende bon." };
  const supabase = await createClient();
  const found = await supabase.from("receipts").select("*").eq("id", parsed.data).eq("user_id", user.id).eq("status", "check").maybeSingle();
  const r = found.data;
  if (!r) return { ok: false, error: "Deze bon is al geboekt of weg." };
  const paid = (PAID_WITH as readonly string[]).includes(paidWith) ? paidWith : r.paid_with;
  const entry = await supabase
    .from("ledger_entries")
    .insert({
      user_id: user.id,
      entry_date: r.receipt_date,
      entry_month: monthOf(r.receipt_date),
      amount_cents: -Number(r.total_cents),
      category: (CATEGORIES as readonly string[]).includes(r.category) ? r.category : "other",
      source: "other",
      paid_with: paid,
      description: r.merchant,
    })
    .select("id")
    .single();
  if (entry.error) return { ok: false, error: SAVE_FAILED };
  const { error } = await supabase
    .from("receipts")
    .update({ status: "booked", check_reason: null, ledger_entry_id: entry.data.id, paid_with: paid })
    .eq("id", r.id)
    .eq("user_id", user.id);
  if (error) return { ok: false, error: SAVE_FAILED };
  refresh();
  return { ok: true };
}

export async function discardReceipt(id: string): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const parsed = ledgerId.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Onbekende bon." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("receipts")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .eq("status", "check")
    .select("image_path");
  if (error) return { ok: false, error: "Weggooien mislukt." };
  const path = data?.[0]?.image_path;
  if (path) await supabase.storage.from("receipts").remove([path]);
  refresh();
  return { ok: true };
}

export async function deleteLedgerEntry(id: string): Promise<ActionResult> {
  const user = await requireFeature("accounting");
  const parsed = ledgerId.safeParse(id);
  if (!parsed.success) return { ok: false, error: "Onbekende regel." };

  const supabase = await createClient();
  const { error } = await supabase.from("ledger_entries").delete().eq("id", parsed.data).eq("user_id", user.id);
  if (error) return { ok: false, error: "Verwijderen mislukt. Probeer het opnieuw." };
  refresh();
  return { ok: true };
}

/** "Koppel ING": stuurt je naar ING om zelf te bevestigen. */
export async function connectIng(): Promise<void> {
  await requireAdmin();
  const state = crypto.randomUUID();
  const started = await startIng(state);
  if (!started.ok) redirect("/boekhouding?ing=mislukt");
  (await cookies()).set("ing_state", state, { httpOnly: true, secure: true, sameSite: "lax", maxAge: 900, path: "/boekhouding" });
  redirect(started.url);
}
