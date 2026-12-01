import { z } from "zod";
import { isValidISODate } from "@/lib/dates";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maximaal ${max} tekens.`)
    .transform((v) => (v === "" ? null : v));

/** Ziet de tekst eruit als een echte sleutel? Dan weigeren we hem: de app bewaart nooit geheime waarden. */
export function looksLikeSecret(value: string): boolean {
  return /\b(sk-[A-Za-z0-9_-]{12,}|tvly-[A-Za-z0-9_-]{8,}|ghp_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,}|eyJ[A-Za-z0-9_-]{20,}\.|sb_(?:secret)_[A-Za-z0-9_-]{8,}|\d{8,10}:[A-Za-z0-9_-]{30,})/.test(
    value,
  );
}

const noSecret = (v: string | null) => !v || !looksLikeSecret(v);
const SECRET_MESSAGE = "Dit lijkt een echte sleutel. Bewaar hier nooit de waarde zelf, alleen waar hij staat.";

export const credentialFields = z
  .object({
    name: z.string().trim().min(1, "Geef de sleutel een naam.").max(80, "Maximaal 80 tekens."),
    purpose: optionalText(200),
    location: optionalText(120),
    expires_on: z
      .string()
      .trim()
      .refine((v) => v === "" || (isValidISODate(v) && v >= "2000-01-01" && v <= "2100-12-31"), "Kies een geldige datum.")
      .transform((v) => (v === "" ? null : v)),
    note: optionalText(500),
  })
  .refine((d) => !looksLikeSecret(d.name), { message: SECRET_MESSAGE, path: ["name"] })
  .refine((d) => noSecret(d.purpose), { message: SECRET_MESSAGE, path: ["purpose"] })
  .refine((d) => noSecret(d.location), { message: SECRET_MESSAGE, path: ["location"] })
  .refine((d) => noSecret(d.note), { message: SECRET_MESSAGE, path: ["note"] });

export const credentialId = z.uuid("Onbekende sleutel.");
