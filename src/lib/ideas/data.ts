import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { Idea } from "./logic";

const COLUMNS = "id, title, body, status, image_path, created_at";

/** Alle ideeën van jou. Faalt zichtbaar, nooit stil. */
export async function loadIdeas(): Promise<LoadResult<Idea[]>> {
  const user = await requireFeature("ideas");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("ideas")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(1000);

  if (error) {
    console.error("Ideeën laden mislukt", { code: error.code });
    return { ok: false };
  }
  return { ok: true, data: (data ?? []) as Idea[] };
}
