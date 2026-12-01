import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CERT_BUCKET, isOwnPath, mimeForPath } from "@/lib/certificates/image";
import { certId } from "@/lib/certificates/schema";

/**
 * Toont de afbeelding van één certificaat. De bucket is privé: alleen jij, ingelogd,
 * komt hier langs, en alleen voor je eigen certificaten.
 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await requireFeature("trading");
  const { id } = await context.params;

  const parsed = certId.safeParse(id);
  if (!parsed.success) return new Response("Niet gevonden", { status: 404 });

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("certificates")
    .select("image_path")
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .maybeSingle();

  const path = (row?.image_path as string | null | undefined) ?? null;
  const mime = path ? mimeForPath(path) : null;
  if (!path || !mime || !isOwnPath(path, user.id)) {
    return new Response("Niet gevonden", { status: 404 });
  }

  const { data: blob, error } = await supabase.storage.from(CERT_BUCKET).download(path);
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
