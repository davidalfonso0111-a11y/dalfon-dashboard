import { botKeyMatches } from "@/lib/bot/auth";
import { addToInbox, answer } from "@/lib/bot/data";
import { isTopic } from "@/lib/bot/logic";

/**
 * Alleen-lezen gegevens voor je eigen n8n-bot. Geen login-sessie, maar een geheime sleutel
 * in de header `x-bot-key`. Zonder (juiste) sleutel is dit adres niet te onderscheiden van een
 * pagina die niet bestaat. GET leest. De ENIGE schrijfactie is POST op /api/bot/postvak, en die
 * kan alleen een voorstel toevoegen aan het AI-postvak (zie lib/bot/db.ts).
 */

const MAX_BODY_CHARS = 8_000;

const HEADERS = {
  "Cache-Control": "no-store",
  "X-Robots-Tag": "noindex",
  "X-Content-Type-Options": "nosniff",
} as const;

const NOT_FOUND = () => new Response("Niet gevonden", { status: 404, headers: HEADERS });

export async function GET(request: Request, context: { params: Promise<{ topic: string }> }) {
  if (!(await botKeyMatches(request.headers.get("x-bot-key")))) return NOT_FOUND();

  const { topic } = await context.params;
  if (!isTopic(topic)) return NOT_FOUND();

  const result = await answer(topic, new URL(request.url).searchParams);
  return Response.json(result.body, { status: result.status, headers: HEADERS });
}

export async function POST(request: Request, context: { params: Promise<{ topic: string }> }) {
  if (!(await botKeyMatches(request.headers.get("x-bot-key")))) return NOT_FOUND();

  const { topic } = await context.params;
  if (topic !== "postvak") return NOT_FOUND();

  const raw = await request.text();
  if (raw.length > MAX_BODY_CHARS) {
    return Response.json({ error: "Bericht is te groot" }, { status: 413, headers: HEADERS });
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Geen geldige JSON" }, { status: 400, headers: HEADERS });
  }

  const result = await addToInbox(json);
  return Response.json(result.body, { status: result.status, headers: HEADERS });
}
