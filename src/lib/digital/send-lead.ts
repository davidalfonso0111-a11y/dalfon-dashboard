"use client";

/** Verstuurt een lead van de homepage (formulier of assistent) naar de eigen /api/lead. Nergens anders heen. */
export type SendResult = { ok: true } | { ok: false; error: string; field?: string };

const OFFLINE = "Geen verbinding. Probeer het opnieuw of mail naar dalfondigital@gmail.com.";

export async function sendLead(body: Record<string, unknown>): Promise<SendResult> {
  try {
    const res = await fetch("/api/lead", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; field?: string };
    if (res.ok && json.ok) return { ok: true };
    return { ok: false, error: json.error ?? "Versturen mislukt. Probeer het opnieuw.", field: json.field };
  } catch {
    return { ok: false, error: OFFLINE };
  }
}
