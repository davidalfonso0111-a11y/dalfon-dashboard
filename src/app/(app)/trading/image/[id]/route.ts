import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BUCKET, isOwnPath, mimeForPath } from "@/lib/trading/image";
import { tradeId } from "@/lib/trading/schema";

/**
 * Toont één afbeelding van een trade (het id in het adres is het id van de afbeelding).
 * De bucket is privé: alleen jij, ingelogd, komt hier langs, en alleen voor je eigen afbeeldingen.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await requireFeature("trading");
  const { id } = await context.params;

  const parsed = tradeId.safeParse(id);
  if (!parsed.success) return new Response("Niet gevonden", { status: 404 });

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("trade_images")
    .select("image_path")
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .maybeSingle();

  const path = (row?.image_path as string | null | undefined) ?? null;
  const mime = path ? mimeForPath(path) : null;
  if (!path || !mime || !isOwnPath(path, user.id)) {
    return new Response("Niet gevonden", { status: 404 });
  }

  const { data: blob, error } = await supabase.storage.from(BUCKET).download(path);
  if (error || !blob) return new Response("Niet gevonden", { status: 404 });

  return new Response(blob, {
    headers: {
      "Content-Type": mime,
      "Content-Disposition": "inline",
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300",
    },
  });
}
