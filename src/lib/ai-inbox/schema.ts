import { z } from "zod";
import { hasNoControlChars, isValidEmail } from "./logic";

export const inboxId = z.uuid();

/** Een mailconcept aanpassen. Ontvanger en onderwerp mogen geen regeleinden bevatten. */
export const updateEmailSchema = z.object({
  id: inboxId,
  to: z
    .string()
    .trim()
    .refine((v) => isValidEmail(v) && hasNoControlChars(v), "Vul een geldig e-mailadres in."),
  subject: z
    .string()
    .trim()
    .min(1, "Geef de mail een onderwerp.")
    .max(120, "Het onderwerp is maximaal 120 tekens.")
    .refine(hasNoControlChars, "Het onderwerp mag geen regeleinden bevatten."),
  text: z.string().trim().min(1, "Schrijf een tekst voor de mail.").max(2000, "De tekst is maximaal 2000 tekens."),
});
