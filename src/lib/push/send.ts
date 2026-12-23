import "server-only";
import { sendNotification } from "web-push";
import { createClient } from "@/lib/supabase/server";
import { pushKeys, siteUrl } from "@/lib/env";
import { claimSchema, isGone } from "./logic";

/**
 * Verstuurt één klaargezette melding. Het ID komt van de database (zie de migratie push.sql) en werkt
 * maar één keer. De tekst en de toestellen komen altijd uit de database, nooit uit het verzoek.
 */
export async function sendQueuedPush(id: string): Promise<{ sent: number; failed: number } | null> {
  const keys = pushKeys();
  if (!keys) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("claim_push", { p_id: id });
  if (error) console.error("Melding ophalen mislukt", { code: error.code });
  const claim = claimSchema.safeParse(data);
  if (error || !claim.success) return null;

  const { subscriptions, ...message } = claim.data;
  const results = await Promise.allSettled(
    subscriptions.map((s) =>
      sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(message),
        {
          vapidDetails: { subject: siteUrl(), publicKey: keys.publicKey, privateKey: keys.privateKey },
          TTL: 12 * 60 * 60,
          urgency: "high",
          timeout: 8000,
        },
      ),
    ),
  );

  const gone: string[] = [];
  let failed = 0;
  results.forEach((r, i) => {
    if (r.status === "fulfilled") return;
    failed++;
    const statusCode = (r.reason as { statusCode?: unknown })?.statusCode;
    if (isGone(statusCode)) gone.push(subscriptions[i].endpoint);
    // Het adres van het toestel niet loggen.
    else console.error("Melding versturen mislukt", { statusCode });
  });
  if (gone.length > 0) {
    const { error: cleanup } = await supabase.rpc("finish_push", { p_id: id, p_gone: gone });
    if (cleanup) console.error("Oude toestellen opruimen mislukt", { code: cleanup.code });
  }
  return { sent: results.length - failed, failed };
}
