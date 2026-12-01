import { z } from "zod";
import { isValidISODate } from "@/lib/dates";

export const certTitle = z
  .string()
  .trim()
  .min(1, "Geef het certificaat een titel.")
  .max(120, "Maximaal 120 tekens.");

/** Leeg = geen tekst. */
export const certBody = z
  .string()
  .max(2000, "Maximaal 2000 tekens.")
  .transform((v) => {
    const t = v.trim();
    return t === "" ? null : t;
  });

export const certDate = z
  .string()
  .trim()
  .refine((v) => isValidISODate(v), "Kies een geldige datum.")
  .refine((v) => v >= "2000-01-01" && v <= "2100-12-31", "Kies een datum tussen 2000 en 2100.");

export const certId = z.uuid();

export const createCertSchema = z.object({ title: certTitle, date: certDate, body: certBody });
export const updateCertSchema = z.object({ id: certId, title: certTitle, date: certDate, body: certBody });
