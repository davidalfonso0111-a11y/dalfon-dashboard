import "server-only";
import { getAuthorizedUser } from "@/lib/auth";
import { aiclipperFeedKey, aiclipperFeedUrl } from "@/lib/env";
import { parseClipperFeed, type AiClip } from "./rules";

const TIMEOUT_MS = 8000;
const MAX_BYTES = 5_000_000;

export type AiClipperResult = { state: "ok"; clips: AiClip[] } | { state: "off" | "error"; detail: string };

/**
 * Enige plek die met je AI Clipper praat, en alleen om te LEZEN:
 * - uitsluitend GET naar AICLIPPER_FEED_URL (de n8n-workflow "03 Dashboard API")
 * - geen body, redirects worden niet gevolgd
 * - de sleutel komt alleen uit de server-omgeving (AICLIPPER_FEED_KEY) en gaat nooit naar de browser
 */
export async function loadAiClips(): Promise<AiClipperResult> {
  // De clipper is van de beheerder: andere gebruikers zien deze clips nooit.
  const viewer = await getAuthorizedUser();
  if (!viewer?.isAdmin) return { state: "off", detail: "Alleen voor de beheerder" };

  const url = aiclipperFeedUrl();
  const key = aiclipperFeedKey();
  if (!url || !key) return { state: "off", detail: "AICLIPPER_FEED_KEY ontbreekt in Vercel (de sleutel uit de n8n-workflow Dashboard feed)" };

  try {
    const response = await fetch(`${url}?key=${encodeURIComponent(key)}`, {
      method: "GET",
      redirect: "manual",
      // Kort cachen: het dashboard ververst /clipping elke 10 s, zo zie je een nieuwe clip snel
      // zonder je VPS bij elke klik opnieuw te bevragen.
      next: { revalidate: 8 },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: "application/json", "user-agent": "DalfonDashboard-ReadOnly/1.0" },
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return { state: "error", detail: describeStatus(response.status) };
    }
    const text = await response.text();
    if (text.length > MAX_BYTES) return { state: "error", detail: "Antwoord van de AI Clipper is te groot" };
    if (!text.trim()) return { state: "error", detail: "De AI Clipper gaf een leeg antwoord: klopt de sleutel en staat workflow 03 aan?" };
    const clips = parseClipperFeed(JSON.parse(text));
    return clips ? { state: "ok", clips } : { state: "error", detail: "Antwoord van de AI Clipper niet begrepen" };
  } catch {
    return { state: "error", detail: "AI Clipper niet bereikbaar" };
  }
}

function describeStatus(status: number): string {
  if (status === 401 || status === 403) return "De AI Clipper weigert de sleutel.";
  if (status === 404) return "Workflow 03 niet gevonden: staat hij aan (Publish) en klopt het adres?";
  return "De AI Clipper antwoordt niet zoals verwacht.";
}
