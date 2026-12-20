import { z } from "zod";
import { BUDGETS, KINDS, STATUSES, TIMINGS } from "./logic";

const optional = (max: number, message: string) =>
  z
    .string()
    .max(max, message)
    .transform((v) => {
      const t = v.trim();
      return t === "" ? null : t;
    });

/** Wat een bezoeker invult op de landingspage. */
export const aanvraagSchema = z.object({
  name: z.string().trim().min(1, "Vul je naam in.").max(120, "Je naam mag maximaal 120 tekens zijn."),
  email: z.string().trim().max(200, "Dit e-mailadres is te lang.").pipe(z.email("Vul een geldig e-mailadres in.")),
  company: optional(120, "De bedrijfsnaam mag maximaal 120 tekens zijn."),
  phone: optional(40, "Dit telefoonnummer is te lang."),
  kind: z.enum(KINDS, { error: "Kies wat je nodig hebt." }),
  budget: z.enum(BUDGETS).catch("unknown"),
  timing: z.enum(TIMINGS).catch("flexible"),
  description: z
    .string()
    .trim()
    .min(20, "Vertel in minstens 20 tekens wat je nodig hebt.")
    .max(4000, "Je omschrijving mag maximaal 4000 tekens zijn."),
});

export type AanvraagInput = z.infer<typeof aanvraagSchema>;

export const aanvraagId = z.uuid();
export const setStatusSchema = z.object({ id: aanvraagId, status: z.enum(STATUSES) });
export const setNoteSchema = z.object({
  id: aanvraagId,
  note: optional(4000, "Je notitie mag maximaal 4000 tekens zijn."),
});

/** Minstens zoveel milliseconden tussen het openen van de pagina en verzenden (bots zijn sneller). */
export const MIN_FILL_MS = 3000;

/** Spamfilter: het verborgen veld moet leeg zijn en het formulier niet razendsnel ingevuld. */
export function looksLikeSpam(honeypot: unknown, startedAt: unknown, now = Date.now()): boolean {
  if (typeof honeypot === "string" && honeypot.trim() !== "") return true;
  const started = Number(startedAt);
  if (!Number.isFinite(started) || started <= 0) return true;
  return now - started < MIN_FILL_MS;
}
