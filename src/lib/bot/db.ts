import "server-only";
import { createClient } from "@supabase/supabase-js";
import { allowedUserId, serviceRoleKey, supabaseConfig } from "@/lib/env";
import { inboxLimitReached, type InboxEntry } from "./logic";

/**
 * De ENIGE plek in de app die de Supabase-sleutel met volledige rechten gebruikt. De client verlaat
 * deze module nooit. Er zijn precies drie functies:
 * - botReceiptFile: alleen LEZEN van je eigen bonfoto's (map met jouw gebruikers-ID), voor het kwartaalbestand.
 * - botSelect: alleen LEZEN, uit een vaste lijst tabellen, altijd gefilterd op jouw gebruikers-ID.
 * - botAddInbox: alleen TOEVOEGEN, en uitsluitend in de tabel ai_inbox (het AI-postvak), met limieten.
 * Er is geen update, delete, upsert of rpc, en niets kan in taken, trades, ideeën, betalingen of projecten schrijven.
 */

export const BOT_TABLES = ["tasks", "ideas", "projects", "project_links", "payments", "trades", "ai_inbox", "ledger_entries", "receipts", "debts", "crypto_changes", "bank_links"] as const;
export type BotTable = (typeof BOT_TABLES)[number];

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type BotQuery = {
  limit: number;
  /** [kolom, waarde]: kolom >= waarde */
  gte?: [string, string];
  /** [kolom, waarde]: kolom <= waarde */
  lte?: [string, string];
  /** [kolom, oplopend] */
  order?: [string, boolean];
};

export type BotRows = { ok: true; rows: Record<string, unknown>[] } | { ok: false };

function adminClient() {
  const userId = allowedUserId();
  const key = serviceRoleKey();
  if (!key || !userId || !UUID_RE.test(userId)) return null;
  const { url } = supabaseConfig();
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return { client, userId };
}

export async function botSelect(table: BotTable, columns: string, query: BotQuery): Promise<BotRows> {
  const admin = adminClient();
  if (!admin || !BOT_TABLES.includes(table)) return { ok: false };
  const { client, userId } = admin;

  let q = client.from(table).select(columns).eq("user_id", userId);
  if (query.gte) q = q.gte(query.gte[0], query.gte[1]);
  if (query.lte) q = q.lte(query.lte[0], query.lte[1]);
  if (query.order) q = q.order(query.order[0], { ascending: query.order[1] });
  const { data, error } = await q.limit(Math.min(Math.max(query.limit, 1), 2000));

  if (error) {
    console.error("Bot-lezing mislukt", { table, code: error.code });
    return { ok: false };
  }
  return { ok: true, rows: (data ?? []) as unknown as Record<string, unknown>[] };
}

export type AddInboxResult = { ok: true; id: string } | { ok: false; reason: "limit" | "failed" };

/** Voegt één voorstel toe aan het AI-postvak. De enige schrijfactie van de bot. */
export async function botAddInbox(entry: InboxEntry): Promise<AddInboxResult> {
  const admin = adminClient();
  if (!admin) return { ok: false, reason: "failed" };
  const { client, userId } = admin;

  const recent = await client
    .from("ai_inbox")
    .select("status, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(500);
  if (recent.error) return { ok: false, reason: "failed" };
  if (inboxLimitReached((recent.data ?? []) as { status: string; created_at: string }[], new Date())) {
    return { ok: false, reason: "limit" };
  }

  const { data, error } = await client
    .from("ai_inbox")
    .insert({
      user_id: userId,
      kind: entry.kind,
      title: entry.title,
      body: entry.body,
      due_date: entry.due_date,
      to_address: entry.to_address,
    })
    .select("id")
    .single();
  if (error || !data) {
    console.error("Postvak toevoegen mislukt", { code: error?.code });
    return { ok: false, reason: "failed" };
  }
  return { ok: true, id: String(data.id) };
}

/** Eén bonfoto uit je eigen map in de privébucket "receipts". */
export async function botReceiptFile(path: string): Promise<Uint8Array | null> {
  const admin = adminClient();
  if (!admin || !path.startsWith(`${admin.userId}/`) || path.includes("..")) return null;
  const { data, error } = await admin.client.storage.from("receipts").download(path);
  return error || !data ? null : new Uint8Array(await data.arrayBuffer());
}
