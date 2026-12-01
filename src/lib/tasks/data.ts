import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Task } from "./logic";
import type { LoadResult } from "@/lib/result";

const COLUMNS = "id, title, due_date, completed_at, created_at";

/** Alle open taken + de laatst afgevinkte taken. Faalt zichtbaar, nooit stil. */
export async function loadTasks(
  completedLimit = 20,
): Promise<LoadResult<Task[]>> {
  const user = await requireFeature("tasks");
  const supabase = await createClient();

  const [open, done] = await Promise.all([
    supabase
      .from("tasks")
      .select(COLUMNS)
      .eq("user_id", user.id)
      .is("completed_at", null)
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(500),
    completedLimit > 0
      ? supabase
          .from("tasks")
          .select(COLUMNS)
          .eq("user_id", user.id)
          .not("completed_at", "is", null)
          .order("completed_at", { ascending: false })
          .limit(completedLimit)
      : Promise.resolve({ data: [] as Task[], error: null }),
  ]);

  if (open.error || done.error) {
    console.error("Taken laden mislukt", {
      open: open.error?.code,
      done: done.error?.code,
    });
    return { ok: false };
  }

  return {
    ok: true,
    data: [...(open.data as Task[]), ...((done.data ?? []) as Task[])],
  };
}
