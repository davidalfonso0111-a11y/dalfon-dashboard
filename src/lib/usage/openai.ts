import "server-only";
import { openAiAdminKey } from "@/lib/env";
import { monthStartUnix, sumOpenAiCosts } from "./logic";

const TIMEOUT_MS = 10_000;
const MAX_PAGES = 3;

export type OpenAiResult =
  | { state: "ok"; usd: number; since: number }
  | { state: "not-configured" }
  | { state: "error"; detail: string };

/**
 * Leest de OpenAI-kosten van deze maand (alle projecten samen).
 * Uitsluitend GET naar één vast adres (/v1/organization/costs), zonder body en zonder redirects te volgen.
 * De admin-sleutel komt alleen uit de server-omgeving (OPENAI_ADMIN_KEY) en gaat alleen naar api.openai.com.
 */
export async function loadOpenAiCosts(now: Date = new Date()): Promise<OpenAiResult> {
  const key = openAiAdminKey();
  if (!key) return { state: "not-configured" };

  const since = monthStartUnix(now);
  let usd = 0;
  let page: string | null = null;

  try {
    for (let i = 0; i < MAX_PAGES; i++) {
      const params = new URLSearchParams({ start_time: String(since), bucket_width: "1d", limit: "31" });
      if (page) params.set("page", page);
      const response = await fetch(`https://api.openai.com/v1/organization/costs?${params.toString()}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.status === 401 || response.status === 403) {
        return { state: "error", detail: "OpenAI weigert de sleutel: gebruik een admin-sleutel (sk-admin-…)" };
      }
      if (!response.ok) return { state: "error", detail: `OpenAI antwoordde met ${response.status}` };
      const sum = sumOpenAiCosts(await response.json());
      if (!sum) return { state: "error", detail: "Onverwacht antwoord van OpenAI" };
      usd += sum.usd;
      if (!sum.hasMore || !sum.nextPage) break;
      page = sum.nextPage;
    }
    return { state: "ok", usd, since };
  } catch {
    return { state: "error", detail: "OpenAI niet bereikbaar" };
  }
}
