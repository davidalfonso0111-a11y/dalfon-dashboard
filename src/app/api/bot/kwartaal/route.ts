import { botKeyMatches } from "@/lib/bot/auth";
import { botQuarterFile } from "@/lib/boekhouding/bot-books";
import { previousQuarter, quarterOf } from "@/lib/boekhouding/report";
import { todayISO } from "@/lib/dates";

/**
 * Kwartaalbestand voor Eunice (n8n): GET met header `x-bot-key`.
 * ?q=2026-Q4 (zonder q: het vorige, afgesloten kwartaal) &soort=pdf|xlsx. Alleen lezen.
 */
export async function GET(request: Request) {
  const notFound = () => new Response("Niet gevonden", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!(await botKeyMatches(request.headers.get("x-bot-key")))) return notFound();
  const params = new URL(request.url).searchParams;
  const file = await botQuarterFile(
    params.get("q") ?? previousQuarter(quarterOf(todayISO())),
    params.get("soort") === "xlsx" ? "xlsx" : "pdf",
  );
  if (file === "failed") return Response.json({ error: "Gegevens ophalen mislukt, probeer later" }, { status: 502 });
  return file ?? notFound();
}
