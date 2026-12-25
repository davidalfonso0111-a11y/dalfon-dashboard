import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Task } from "./logic";
import type { LoadResult } from "@/lib/result";

const BASE_COLUMNS = "id, title, due_date, completed_at, created_at";
const COLUMNS = `${BASE_COLUMNS}, project_id, priority, repeat, parent_id`;
/** Postgres-fout als een kolom (nog) niet bestaat: dan zonder project_id laden. */
const UNDEFINED_COLUMN = "42703";

/** Alle open taken + de laatst afgevinkte taken. Faalt zichtbaar, nooit stil. */
export async function loadTasks(
  completedLimit = 20,
): Promise<LoadResult<Task[]>> {
  const first = await query(COLUMNS, completedLimit);
  // Werkt ook als de SQL voor taken per project nog niet gedraaid is.
  if (!first.ok && first.code === UNDEFINED_COLUMN) return toResult(await query(BASE_COLUMNS, completedLimit));
  return toResult(first);
}

function toResult(r: Awaited<ReturnType<typeof query>>): LoadResult<Task[]> {
  return r.ok ? { ok: true, data: r.data } : { ok: false };
}

async function query(
  columns: string,
  completedLimit: number,
): Promise<{ ok: true; data: Task[] } | { ok: false; code?: string }> {
  const user = await requireFeature("tasks");
  const supabase = await createClient();

  const [open, done, subs] = await Promise.all([
    supabase
      .from("tasks")
      .select(columns)
      .eq("user_id", user.id)
      .is("completed_at", null)
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(500),
    completedLimit > 0
      ? supabase
          .from("tasks")
          .select(columns)
          .eq("user_id", user.id)
          .not("completed_at", "is", null)
          .order("completed_at", { ascending: false })
          .limit(completedLimit)
      : Promise.resolve({ data: [] as Task[], error: null }),
    // Afgevinkte subtaken horen bij hun (open) hoofdtaak, ook als ze buiten de laatste afgevinkte vallen.
    columns.includes("parent_id")
      ? supabase
          .from("tasks")
          .select(columns)
          .eq("user_id", user.id)
          .not("parent_id", "is", null)
          .not("completed_at", "is", null)
          .order("completed_at", { ascending: false })
          .limit(200)
      : Promise.resolve({ data: [] as Task[], error: null }),
  ]);

  if (open.error || done.error) {
    const code = open.error?.code ?? done.error?.code;
    if (code !== UNDEFINED_COLUMN) {
      console.error("Taken laden mislukt", {
        open: open.error?.code,
        done: done.error?.code,
      });
    }
    return { ok: false, code };
  }

  const all = [
    ...(open.data as unknown as Task[]),
    ...((done.data ?? []) as unknown as Task[]),
    ...((subs.data ?? []) as unknown as Task[]),
  ];
  return { ok: true, data: [...new Map(all.map((t) => [t.id, t])).values()] };
}

/** Bestaat de kolom tasks.project_id al (SQL voor taken per project gedraaid)? */
export async function projectTasksReady(): Promise<boolean> {
  await requireFeature("tasks");
  const supabase = await createClient();
  const { error } = await supabase.from("tasks").select("project_id").limit(1);
  return !error;
}
