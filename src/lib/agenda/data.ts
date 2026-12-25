import "server-only";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { addDays } from "@/lib/dates";
import type { LoadResult } from "@/lib/result";
import { brusselsToISO, gridRange, type CalendarEvent, type Deadline } from "./logic";

const EVENT_COLUMNS = "id, title, kind, starts_at, ends_at, all_day, notes, remind_minutes_before, source, series_id";

type TaskRow = { id: string; title: string; due_date: string; completed_at: string | null };

function toDeadlines(rows: TaskRow[]): Deadline[] {
  return rows.map((t) => ({ id: t.id, title: t.title, due_date: t.due_date, done: t.completed_at !== null }));
}

/** Afspraken en taakdeadlines van het hele maandraster. Faalt zichtbaar, nooit stil. */
export async function loadAgenda(
  ym: string,
): Promise<LoadResult<{ events: CalendarEvent[]; deadlines: Deadline[] }>> {
  const user = await requireAdmin();
  const supabase = await createClient();
  const { from, to } = gridRange(ym);

  const [events, tasks] = await Promise.all([
    supabase
      .from("calendar_events")
      .select(EVENT_COLUMNS)
      .eq("user_id", user.id)
      .gte("starts_at", brusselsToISO(from, "00:00"))
      .lt("starts_at", brusselsToISO(addDays(to, 1), "00:00"))
      .order("starts_at", { ascending: true })
      .limit(1000),
    supabase
      .from("tasks")
      .select("id, title, due_date, completed_at")
      .eq("user_id", user.id)
      .gte("due_date", from)
      .lte("due_date", to)
      .limit(1000),
  ]);

  if (events.error || tasks.error) {
    console.error("Agenda laden mislukt", { events: events.error?.code, tasks: tasks.error?.code });
    return { ok: false };
  }
  return {
    ok: true,
    data: {
      events: (events.data ?? []) as unknown as CalendarEvent[],
      deadlines: toDeadlines((tasks.data ?? []) as unknown as TaskRow[]),
    },
  };
}

/** Wat eraan komt: de volgende afspraken en openstaande deadlines, los van de getoonde maand. */
export async function loadUpcoming(
  today: string,
): Promise<LoadResult<{ events: CalendarEvent[]; deadlines: Deadline[] }>> {
  const user = await requireAdmin();
  const supabase = await createClient();

  const [events, tasks] = await Promise.all([
    supabase
      .from("calendar_events")
      .select(EVENT_COLUMNS)
      .eq("user_id", user.id)
      .gte("starts_at", brusselsToISO(today, "00:00"))
      .order("starts_at", { ascending: true })
      .limit(6),
    supabase
      .from("tasks")
      .select("id, title, due_date, completed_at")
      .eq("user_id", user.id)
      .is("completed_at", null)
      .gte("due_date", today)
      .order("due_date", { ascending: true })
      .limit(6),
  ]);

  if (events.error || tasks.error) {
    console.error("Komende agenda laden mislukt", { events: events.error?.code, tasks: tasks.error?.code });
    return { ok: false };
  }
  return {
    ok: true,
    data: {
      events: (events.data ?? []) as unknown as CalendarEvent[],
      deadlines: toDeadlines((tasks.data ?? []) as unknown as TaskRow[]),
    },
  };
}
