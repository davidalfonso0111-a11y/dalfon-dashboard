import { z } from "zod";
import { parseRepo } from "@/lib/github/rules";
import { LINK_KINDS, validateCheckUrl } from "@/lib/status/check-rules";
import { isoDate } from "@/lib/ledger/schema";
import { parseBalance } from "@/lib/finance/schema";
import { PROJECT_SCOPES, PROJECT_STATUSES } from "./logic";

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

export const createProjectSchema = z.object({
  name: projectName,
  scope: z.enum(PROJECT_SCOPES).catch("internal"),
});

/** Leeg = niets; anders een bedrag in euro → eurocent (niet negatief). */
const optionalEuro = z.string().transform((value, ctx) => {
  const v = value.trim();
  if (v === "") return null;
  const cents = parseBalance(v);
  if (cents === "invalid" || cents < 0) {
    ctx.addIssue({ code: "custom", message: "Vul een bedrag in euro in, bv. 2500." });
    return z.NEVER;
  }
  return cents;
});

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((v) => (v === "" ? null : v));

export const projectDetailsSchema = z.object({
  id,
  description: optionalText(2000, "Omschrijving: maximaal 2000 tekens."),
  scope: z.enum(PROJECT_SCOPES, { message: "Kies intern of extern." }),
  status: z.enum(PROJECT_STATUSES, { message: "Kies een status." }),
  client: optionalText(80, "Klant: maximaal 80 tekens."),
  budget: optionalEuro,
  deadline: z.union([z.literal(""), isoDate]).transform((v) => (v === "" ? null : v)),
});

export const progressSchema = z.object({
  id,
  progress: z.coerce.number().int("Kies een heel getal.").min(0).max(100),
});

export const projectIncomeSchema = z.object({
  projectId: id,
  date: isoDate,
  amount: z.string().transform((value, ctx) => {
    const cents = parseBalance(value);
    if (cents === "invalid" || cents === 0) {
      ctx.addIssue({ code: "custom", message: "Vul een bedrag in, bv. 750 (of -50 voor een kost)." });
      return z.NEVER;
    }
    return cents;
  }),
  description: z.string().trim().min(1, "Geef een omschrijving, bv. Factuur 1.").max(120, "Maximaal 120 tekens."),
});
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

/** Leeg = ontkoppelen, anders een Vercel-project-ID "prj_…". */
export const vercelProjectId = z
  .union([z.literal(""), z.string().regex(/^prj_[A-Za-z0-9]{6,64}$/, "Kies een Vercel-project uit de lijst.")])
  .transform((v) => (v === "" ? null : v));

export const setVercelSchema = z.object({ id, vercelId: vercelProjectId });

/** Samenvoegen: het project dat blijft + 1 tot 20 andere (allemaal verschillend). */
export const mergeProjectsSchema = z
  .object({
    keepId: id,
    otherIds: z.array(id).min(1, "Kies minstens twee projecten.").max(20),
    /** Leeg = de naam van het gekozen project blijft. */
    newName: z.union([z.literal(""), projectName]),
  })
  .refine((v) => new Set([v.keepId, ...v.otherIds]).size === v.otherIds.length + 1, {
    message: "Kies elk project maar één keer.",
  });

/** Portfoliotekst: leeg = terug naar het voorstel van het dashboard. */
export const portfolioTextSchema = z.object({
  id,
  text: z
    .string()
    .trim()
    .max(4000, "Maximaal 4000 tekens.")
    .transform((v) => (v === "" ? null : v)),
});
