import "server-only";
import type { LoadResult } from "@/lib/result";
import { FEED_URL, feedCovers, parseFeed, type FfEvent } from "./rules";

const TIMEOUT_MS = 6000;
const MAX_BYTES = 1_000_000;
/** Normaal hooguit een paar keer per dag ophalen: de kalender verandert zelden. */
const NORMAL_REVALIDATE_S = 6 * 60 * 60;
/** Oude weekkalender in de cache (maandagochtend)? Dan sneller opnieuw proberen. */
const FRESH_REVALIDATE_S = 10 * 60;

async function fetchFeed(revalidate: number): Promise<FfEvent[] | null> {
  try {
    const response = await fetch(FEED_URL, {
      method: "GET",
      redirect: "manual",
      next: { revalidate },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: "application/json", "user-agent": "DalfonDashboard-ReadOnly/1.0" },
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return null;
    }
    const text = await response.text();
    if (text.length > MAX_BYTES) return null;
    return parseFeed(JSON.parse(text));
  } catch {
    return null;
  }
}

/**
 * Enige plek die met de ForexFactory-kalender praat, en alleen om te LEZEN:
 * - uitsluitend GET naar één vast adres, zonder body en zonder inloggegevens
 * - redirects worden niet gevolgd
 * - het antwoord wordt gevalideerd en nooit als code of HTML gebruikt
 */
export async function loadForexEvents(today: string): Promise<LoadResult<FfEvent[]>> {
  let events = await fetchFeed(NORMAL_REVALIDATE_S);
  if (events && !feedCovers(events, today)) {
    events = (await fetchFeed(FRESH_REVALIDATE_S)) ?? events;
  }
  if (!events) {
    console.error("Economische kalender laden mislukt");
    return { ok: false };
  }
  return { ok: true, data: events };
}
