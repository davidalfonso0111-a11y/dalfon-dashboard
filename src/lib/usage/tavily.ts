import "server-only";
import { tavilyApiKey } from "@/lib/env";
import { parseTavilyUsage, type TavilyUsage } from "./logic";

const TIMEOUT_MS = 10_000;

export type TavilyResult =
  | { state: "ok"; usage: TavilyUsage }
  | { state: "not-configured" }
  | { state: "error"; detail: string };

/**
 * Leest je Tavily-verbruik. Uitsluitend GET naar één vast adres, zonder body en zonder redirects te volgen.
 * De sleutel komt alleen uit de server-omgeving (TAVILY_API_KEY) en gaat alleen naar api.tavily.com.
 */
export async function loadTavilyUsage(): Promise<TavilyResult> {
  const key = tavilyApiKey();
  if (!key) return { state: "not-configured" };

  try {
    const response = await fetch("https://api.tavily.com/usage", {
      method: "GET",
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.status === 401) return { state: "error", detail: "Tavily weigert de sleutel (401)" };
    if (response.status === 429) return { state: "error", detail: "Even te veel aanvragen bij Tavily (429)" };
    if (!response.ok) return { state: "error", detail: `Tavily antwoordde met ${response.status}` };
    const usage = parseTavilyUsage(await response.json());
    return usage ? { state: "ok", usage } : { state: "error", detail: "Onverwacht antwoord van Tavily" };
  } catch {
    return { state: "error", detail: "Tavily niet bereikbaar" };
  }
}
