"use server";

import { revalidatePath } from "next/cache";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import { todayISO } from "@/lib/dates";
import { monthOf } from "@/lib/ledger/logic";
import { dayOf, nextDueDate, paymentLedgerRow, type Repeat } from "@/lib/payments/logic";
import {
  createPaymentSchema,
  paidSchema,
  paymentId,
  updatePaymentSchema,
} from "@/lib/payments/schema";

/**
 * Alle wijzigingen aan betalingen. Enkel jouw eigen database: er wordt nooit iets
 * echt betaald of verstuurd. Elke actie: gebruiker opnieuw controleren → invoer
 * valideren → alleen eigen rijen.
 */

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";
const DELETE_FAILED = "Verwijderen mislukt. Probeer het opnieuw.";

function refresh() {
  // Betaalde bedragen tellen meteen mee in Boekhouding, Financiën en het Overzicht.
  revalidatePath("/", "layout");
}

function firstIssue(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? SAVE_FAILED;
}

export async function createPayment(
  name: string,
  amount: string,
  dueDate: string,
  repeat: string,
): Promise<ActionResult> {
  const user = await requireFeature("payments");
  const parsed = createPaymentSchema.safeParse({ name, amount, dueDate, repeat });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { error } = await supabase.from("payments").insert({
    user_id: user.id,
    name: parsed.data.name,
    amount_cents: parsed.data.amount,
    due_date: parsed.data.dueDate,
    repeat: parsed.data.repeat,
    anchor_day: dayOf(parsed.data.dueDate),
  });
  if (error) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function updatePayment(
  id: string,
  name: string,
  amount: string,
  dueDate: string,
  repeat: string,
): Promise<ActionResult> {
  const user = await requireFeature("payments");
  const parsed = updatePaymentSchema.safeParse({ id, name, amount, dueDate, repeat });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .update({
      name: parsed.data.name,
      amount_cents: parsed.data.amount,
      due_date: parsed.data.dueDate,
      repeat: parsed.data.repeat,
      anchor_day: dayOf(parsed.data.dueDate),
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

/**
 * Betaald markeren.
 * - Terugkerend: de vervaldatum schuift één periode op (zelfde dag van de maand/het jaar).
 * - Eenmalig: wordt als betaald bewaard; terugzetten kan.
 */
export async function setPaymentPaid(id: string, paid: boolean): Promise<ActionResult> {
  const user = await requireFeature("payments");
  const parsed = paidSchema.safeParse({ id, paid });
  if (!parsed.success) return { ok: false, error: SAVE_FAILED };

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("payments")
    .select("id, name, amount_cents, due_date, repeat, anchor_day, paid_at")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError || !current) return { ok: false, error: SAVE_FAILED };

  const repeat = current.repeat as Repeat;
  let changes: { paid_at: string | null; due_date?: string };

  if (repeat === "none") {
    // Al in die toestand: niets opnieuw boeken.
    if (Boolean(current.paid_at) === parsed.data.paid) return { ok: true };
    changes = { paid_at: parsed.data.paid ? new Date().toISOString() : null };
  } else {
    // Terugkerend heeft geen "ongedaan maken": pas de datum zo nodig aan via bewerken.
    if (!parsed.data.paid) return { ok: false, error: SAVE_FAILED };
    changes = {
      paid_at: new Date().toISOString(),
      due_date: nextDueDate(current.due_date as string, repeat, current.anchor_day as number | null),
    };
  }

  const { data, error } = await supabase
    .from("payments")
    .update(changes)
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  if (parsed.data.paid) {
    // Elke keer aanvinken = één uitgave in de Boekhouding (terugkerend bouwt zich zo op).
    const today = todayISO();
    const row = paymentLedgerRow(
      { id: current.id as string, name: current.name as string, amount_cents: current.amount_cents as number | null, repeat },
      today,
    );
    if (row) {
      const { error: ledgerError } = await supabase
        .from("ledger_entries")
        .insert({ ...row, user_id: user.id, entry_month: monthOf(today) });
      if (ledgerError) {
        refresh();
        return { ok: false, error: "Betaald gezet, maar niet in de Boekhouding gekomen. Voeg het daar zelf toe." };
      }
    }
  } else {
    // Eenmalige betaling terug open: haar boekhoudregel verdwijnt ook.
    await supabase.from("ledger_entries").delete().eq("payment_id", parsed.data.id).eq("user_id", user.id);
  }

  refresh();
  return { ok: true };
}

export async function deletePayment(id: string): Promise<ActionResult> {
  const user = await requireFeature("payments");
  const parsed = paymentId.safeParse(id);
  if (!parsed.success) return { ok: false, error: DELETE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payments")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: DELETE_FAILED };

  refresh();
  return { ok: true };
}
