import { getAuthorizedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/dates";

/** Alles wat van jou is in één bestand. Geheimen (syncer, meldingssleutels) en rechten gaan niet mee. */
const TABLES = [
  "tasks", "ideas", "projects", "project_links", "calendar_events", "payments", "ledger_entries", "holdings",
  "crypto_changes", "trades", "trade_images", "coach_messages", "certificates", "clip_campaigns", "clips", "leads",
  "mails", "ai_inbox", "credentials", "debts", "savings_goals", "budgets", "user_settings",
  // Alleen de gegevens van de bonnetjes, niet de foto's. bank_links gaat bewust niet mee (bevat de banksessie).
  "receipts",
] as const;

const PAGE = 1000;

export async function GET() {
  const user = await getAuthorizedUser();
  if (!user?.isAdmin) return new Response("Niet gevonden", { status: 404 });

  const supabase = await createClient();
  const data: Record<string, unknown[]> = {};
  for (const table of TABLES) {
    const rows: unknown[] = [];
    for (let from = 0; ; from += PAGE) {
      const result = await supabase
        .from(table)
        .select("*")
        .eq("user_id", user.id)
        .order(table === "user_settings" ? "user_id" : "id")
        .range(from, from + PAGE - 1);
      // De tabel bestaat pas na de SQL van de nieuwe Boekhouding.
      if (table === "receipts" && result.error?.code === "PGRST205") break;
      // Een halve back-up is erger dan geen: stop met een duidelijke fout.
      if (result.error) return new Response(`Back-up mislukt bij ${table}. Probeer opnieuw.`, { status: 500 });
      rows.push(...result.data);
      if (result.data.length < PAGE) break;
    }
    data[table] = rows;
  }

  const day = todayISO();
  return new Response(JSON.stringify({ gemaaktOp: new Date().toISOString(), data }, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="dalfon-backup-${day}.json"`,
      "cache-control": "no-store",
    },
  });
}
