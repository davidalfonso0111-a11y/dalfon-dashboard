"use client";

import type { Ui } from "./i18n/types";

/** Welke melding uit ui.form.errors erbij hoort: het veld dat niet klopt, "failed" of "offline". */
export type LeadError = keyof Ui["form"]["errors"];
const FIELDS: readonly string[] = ["name", "email", "kind", "message"] satisfies LeadError[];

/** Verstuurt een lead van de homepage (formulier of assistent) naar de eigen /api/lead. Nergens anders heen. */
export async function sendLead(body: Record<string, unknown>): Promise<{ ok: true } | { ok: false; error: LeadError }> {
  try {
    const res = await fetch("/api/lead", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = (await res.json().catch(() => ({}))) as { ok?: boolean; field?: string };
    if (res.ok && json.ok) return { ok: true };
    return { ok: false, error: json.field && FIELDS.includes(json.field) ? (json.field as LeadError) : "failed" };
  } catch {
    return { ok: false, error: "offline" };
  }
}
