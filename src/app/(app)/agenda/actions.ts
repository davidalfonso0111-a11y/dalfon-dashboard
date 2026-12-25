"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import { brusselsToISO } from "@/lib/agenda/logic";
import { createEventSchema, eventId, updateEventSchema } from "@/lib/agenda/schema";

/**
 * Alle wijzigingen aan afspraken en herinneringen vanuit het dashboard. Enkel jouw eigen database.
 * Elke actie: gebruiker opnieuw controleren → invoer valideren → alleen eigen rijen.
 */

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";

function refresh() {
  revalidatePath("/agenda");
  revalidatePath("/");
}

function readForm(formData: FormData) {
  return {
    title: formData.get("title") ?? "",
    kind: formData.get("kind") ?? "afspraak",
    date: formData.get("date") ?? "",
    time: formData.get("time") ?? "",
    endTime: formData.get("endTime") ?? "",
    allDay: formData.get("allDay") === "on",
    notes: formData.get("notes") ?? "",
    remind: formData.get("remind") ?? "",
  };
}

type Parsed = ReturnType<typeof createEventSchema.parse>;

/** Van invoer naar de kolommen. Een hele dag begint om 00:00 en heeft nooit een melding. */
function toColumns(v: Parsed) {
  const allDay = v.kind === "afspraak" && v.allDay;
  return {
    title: v.title,
    kind: v.kind,
    all_day: allDay,
    starts_at: brusselsToISO(v.date, allDay ? "00:00" : (v.time as string)),
    ends_at: !allDay && v.kind === "afspraak" && v.endTime ? brusselsToISO(v.date, v.endTime) : null,
    notes: v.notes,
    remind_minutes_before: allDay ? null : v.kind === "herinnering" ? (v.remind ?? 0) : v.remind,
  };
}

export async function createEvent(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = createEventSchema.safeParse(readForm(formData));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { error } = await supabase
    .from("calendar_events")
    .insert({ user_id: user.id, source: "dashboard", ...toColumns(parsed.data) });
  if (error) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function updateEvent(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = updateEventSchema.safeParse({ ...readForm(formData), id: formData.get("id") ?? "" });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_events")
    .update(toColumns(parsed.data))
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function deleteEvent(id: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = eventId.safeParse(id);
  if (!parsed.success) return { ok: false, error: SAVE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_events")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}
