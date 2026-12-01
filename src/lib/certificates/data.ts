import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import { sortCertificates, type Certificate } from "./logic";

const COLUMNS = "id, title, body, cert_date, image_path, created_at";

/** Al je certificaten, meest recente datum eerst. Faalt zichtbaar, nooit stil. */
export async function loadCertificates(): Promise<LoadResult<Certificate[]>> {
  const user = await requireFeature("trading");
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("certificates")
    .select(COLUMNS)
    .eq("user_id", user.id)
    .order("cert_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1000);

  if (error) {
    console.error("Certificaten laden mislukt", { code: error.code });
    return { ok: false };
  }
  return { ok: true, data: sortCertificates((data ?? []) as Certificate[]) };
}
