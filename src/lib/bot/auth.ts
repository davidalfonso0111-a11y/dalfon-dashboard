import "server-only";
import { timingSafeEqual } from "node:crypto";
import { botApiKey } from "@/lib/env";

async function sha256(value: string): Promise<Buffer> {
  return Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

/**
 * Controleert de geheime sleutel van de bot. Vergelijkt via een hash met een vergelijking die
 * niet verraadt hoeveel tekens kloppen. Geen sleutel ingesteld of een te korte → altijd nee.
 */
export async function botKeyMatches(provided: string | null): Promise<boolean> {
  const key = botApiKey();
  if (!key || !provided) return false;
  return timingSafeEqual(await sha256(provided), await sha256(key));
}
