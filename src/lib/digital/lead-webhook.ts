import "server-only";
import { leadWebhookKey, leadWebhookUrl } from "@/lib/env";

/**
 * Stuurt een nieuwe lead door naar je eigen n8n (N8N_WEBHOOK_URL), bv. om je te mailen.
 * Alleen POST naar dat ene adres uit de omgeving, zonder redirects te volgen, met een time-out van 5 s.
 */
export async function forwardLeadToN8n(lead: Record<string, unknown>): Promise<boolean> {
  const url = leadWebhookUrl();
  if (!url) return false;
  const key = leadWebhookKey();
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...(key ? { "x-dalfon-key": key } : {}) },
      body: JSON.stringify({ ...lead, received_at: new Date().toISOString() }),
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    });
    if (!res.ok) console.error("Lead doorsturen naar n8n mislukt", { status: res.status });
    return res.ok;
  } catch {
    console.error("Lead doorsturen naar n8n mislukt");
    return false;
  }
}
