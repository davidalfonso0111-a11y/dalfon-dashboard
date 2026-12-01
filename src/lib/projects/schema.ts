import { z } from "zod";
import { parseRepo } from "@/lib/github/rules";
import { LINK_KINDS, validateCheckUrl } from "@/lib/status/check-rules";

export const projectName = z
  .string()
  .trim()
  .min(1, "Geef het project een naam.")
  .max(60, "Maximaal 60 tekens.");

export const linkLabel = z
  .string()
  .trim()
  .min(1, "Geef het onderdeel een naam, bv. Website of API.")
  .max(40, "Maximaal 40 tekens.");

/** Geldt als https-adres van een gewone domeinnaam; wordt genormaliseerd opgeslagen. */
export const linkUrl = z
  .string()
  .transform((value, ctx) => {
    const result = validateCheckUrl(value);
    if (!result.ok) {
      ctx.addIssue({ code: "custom", message: result.reason });
      return z.NEVER;
    }
    return result.url;
  });

export const linkKind = z.enum(LINK_KINDS);

export const id = z.uuid();

export const createProjectSchema = z.object({ name: projectName });
export const renameProjectSchema = z.object({ id, name: projectName });
export const moveProjectSchema = z.object({
  id,
  direction: z.enum(["up", "down"]),
});

export const addLinkSchema = z.object({
  projectId: id,
  label: linkLabel,
  url: linkUrl,
  kind: linkKind,
});

export const updateLinkSchema = z.object({
  id,
  label: linkLabel,
  url: linkUrl,
  kind: linkKind,
});

/** Leeg = koppeling verwijderen (null). */
export const githubRepo = z.string().transform((value, ctx) => {
  const result = parseRepo(value);
  if (!result.ok) {
    ctx.addIssue({ code: "custom", message: result.reason });
    return z.NEVER;
  }
  return result.repo;
});

export const setRepoSchema = z.object({ id, repo: githubRepo });
