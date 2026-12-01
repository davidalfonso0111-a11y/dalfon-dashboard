import { requireFeature } from "@/lib/auth";
import { loadTradesForExport } from "@/lib/trading/data";
import { parseMonth } from "@/lib/trading/logic";

/**
 * Geeft je trades terug als JSON, voor de exportknop op de Trading-pagina.
 * Alleen lezen en alleen voor jezelf. ?m=2026-10 = één maand, ?m=all = alles.
 */
export async function GET(request: Request) {
  await requireFeature("trading");

  const m = new URL(request.url).searchParams.get("m");
  let ym: string | null = null;
  if (m !== "all") {
    if (!m || !/^\d{4}-(0[1-9]|1[0-2])$/.test(m)) {
      return new Response("Ongeldige maand", { status: 400 });
    }
    ym = parseMonth(m, m);
  }

  const result = await loadTradesForExport(ym);
  if (!result.ok) return new Response("Laden mislukt", { status: 500 });

  return Response.json(
    { trades: result.data },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
