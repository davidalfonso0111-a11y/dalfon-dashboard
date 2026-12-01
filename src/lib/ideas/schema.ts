import { z } from "zod";
import { STATUSES } from "./logic";

export const ideaTitle = z
  .string()
  .trim()
  .min(1, "Geef je idee een titel.")
  .max(120, "Maximaal 120 tekens.");

/** Leeg = geen tekst. */
export const ideaBody = z
  .string()
  .max(4000, "Maximaal 4000 tekens.")
  .transform((v) => {
    const t = v.trim();
    return t === "" ? null : t;
  });

export const ideaStatus = z.enum(STATUSES);
export const ideaId = z.uuid();

export const createIdeaSchema = z.object({ title: ideaTitle, body: ideaBody });
export const updateIdeaSchema = z.object({ id: ideaId, title: ideaTitle, body: ideaBody });
export const setStatusSchema = z.object({ id: ideaId, status: ideaStatus });
