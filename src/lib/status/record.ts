import "server-only";
import { getAuthorizedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { CheckResult } from "./check-rules";

/**
 * Bewaart het laatste resultaat bij het onderdeel (alleen in jouw eigen database),
 * zodat je ziet "laatst online: …". Een onbekend resultaat wordt niet bewaard.
 * Mislukt het bewaren, dan is dat niet erg: de check zelf blijft gewoon geldig.
 */
export async function recordCheck(linkId: string, result: CheckResult): Promise<void> {
  if (result.state === "unknown") return;
  const user = await getAuthorizedUser();
  if (!user) return;

  const supabase = await createClient();
  const update: Record<string, string | number | null> = {
    last_state: result.state,
    last_status: result.statusCode,
    last_checked_at: result.checkedAt,
  };
  if (result.state === "ok") update.last_ok_at = result.checkedAt;

  const { error } = await supabase
    .from("project_links")
    .update(update)
    .eq("id", linkId)
    .eq("user_id", user.id);
  if (error) console.error("Controleresultaat bewaren mislukt", { code: error.code });
}
