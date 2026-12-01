import { z } from "zod";
import { todayISO } from "@/lib/dates";

/**
 * Regels voor het economische nieuws (ForexFactory-weekkalender), puur en getest zonder netwerk.
 * Wij tonen alleen USD: rood (hoog), oranje (midden), geel (laag) en bank holidays.
 */

export const FEED_URL = "https://nfs.faireconomy.media/ff_calendar_thisweek.json";

export type FfImpact = "high" | "medium" | "low" | "holiday";

export type FfEvent = {
  title: string;
  country: string;
  /** Tijdstip als ISO-string in UTC. */
  at: string;
  /** Kalenderdag in Belgische tijd, YYYY-MM-DD. */
  day: string;
  impact: FfImpact;
};

const rawEvent = z.object({
  title: z.string(),
  country: z.string(),
  date: z.string(),
  impact: z.string(),
});

const IMPACT: Record<string, FfImpact> = {
  high: "high",
  medium: "medium",
  low: "low",
  holiday: "holiday",
};

/** Leest de feed leniënt: onbekende of kapotte regels worden overgeslagen, nooit een crash. */
export function parseFeed(json: unknown): FfEvent[] {
  if (!Array.isArray(json)) return [];
  const events: FfEvent[] = [];
  for (const item of json) {
    const parsed = rawEvent.safeParse(item);
    if (!parsed.success) continue;
    const impact = IMPACT[parsed.data.impact.trim().toLowerCase()];
    if (!impact) continue;
    const date = new Date(parsed.data.date);
    if (Number.isNaN(date.getTime())) continue;
    events.push({
      title: parsed.data.title.trim().slice(0, 120),
      country: parsed.data.country.trim().toUpperCase(),
      at: date.toISOString(),
      day: todayISO(date),
      impact,
    });
  }
  return events;
}

/** USD-events van één dag (Belgische tijd): rood, oranje, geel en bank holidays. Holidays eerst, de rest op tijd. */
export function todaysEvents(
  events: FfEvent[],
  today: string,
  impacts: readonly FfImpact[] = ["high", "medium", "low", "holiday"],
): FfEvent[] {
  return events
    .filter((e) => e.country === "USD" && e.day === today && impacts.includes(e.impact))
    .sort((a, b) => {
      if (a.impact === "holiday" && b.impact !== "holiday") return -1;
      if (b.impact === "holiday" && a.impact !== "holiday") return 1;
      return a.at.localeCompare(b.at);
    });
}

function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/**
 * Dekt de feed vandaag? Op maandagochtend kan een oude weekkalender in de cache zitten;
 * dan halen we vers op. Weekend (na de laatste vrijdag-events) telt nog als gedekt.
 */
export function feedCovers(events: FfEvent[], today: string): boolean {
  if (events.length === 0) return false;
  const days = events.map((e) => e.day).sort();
  return today >= days[0] && today <= addDays(days[days.length - 1], 2);
}
