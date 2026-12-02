import { z } from "zod";
import { isoDate } from "@/lib/ledger/schema";
import { parseBalance } from "@/lib/finance/schema";
import { CAMPAIGN_STATUSES, PLATFORMS } from "./logic";

const MAX_COUNT = 100_000_000_000;

/**
 * Aantallen zoals je ze overneemt uit een app: "15300", "15.300", "15,3k", "1,2M", "2.5K".
 * Leeg = 0.
 */
export function parseCount(input: string): number | "invalid" {
  const v = input.trim().toLowerCase().replace(/\s/g, "");
  if (v === "") return 0;
  const m = /^(\d{1,12}(?:[.,]\d{1,3})*)(k|m|mln)?$/.exec(v);
  if (!m) return "invalid";
  let numberPart = m[1];
  const unit = m[2];
  let value: number;
  if (unit) {
    // Met eenheid: komma of punt is een decimaalteken ("15,3k").
    value = Number(numberPart.replace(",", "."));
    value *= unit === "k" ? 1_000 : 1_000_000;
  } else {
    // Zonder eenheid: punten/komma's zijn duizendtallen ("15.300").
    if (/[.,]\d{1,2}$/.test(numberPart)) return "invalid";
    numberPart = numberPart.replace(/[.,]/g, "");
    value = Number(numberPart);
  }
  if (!Number.isFinite(value)) return "invalid";
  const rounded = Math.round(value);
  return rounded >= 0 && rounded <= MAX_COUNT ? rounded : "invalid";
}

const count = (label: string) =>
  z.string().transform((value, ctx) => {
    const n = parseCount(value);
    if (n === "invalid") {
      ctx.addIssue({ code: "custom", message: `${label}: vul een aantal in zoals 15300 of 15,3k.` });
      return z.NEVER;
    }
    return n;
  });

/** Leeg = geen adres; anders https. */
const optionalHttps = z
  .string()
  .trim()
  .max(500, "Adres: maximaal 500 tekens.")
  .transform((v, ctx) => {
    if (v === "") return null;
    try {
      const u = new URL(v);
      if (u.protocol !== "https:") throw new Error("geen https");
      return u.toString();
    } catch {
      ctx.addIssue({ code: "custom", message: "Gebruik een volledig https-adres." });
      return z.NEVER;
    }
  });

const optionalEuro = (label: string) =>
  z.string().transform((value, ctx) => {
    const v = value.trim();
    if (v === "") return null;
    const cents = parseBalance(v);
    if (cents === "invalid" || cents < 0) {
      ctx.addIssue({ code: "custom", message: `${label}: vul een bedrag in euro in.` });
      return z.NEVER;
    }
    return cents;
  });

export const campaignFields = z.object({
  name: z.string().trim().min(1, "Geef de campagne een naam.").max(80, "Maximaal 80 tekens."),
  rate: optionalEuro("Tarief per 1.000 views"),
  budget: optionalEuro("Budget"),
  status: z.enum(CAMPAIGN_STATUSES).catch("active"),
  url: optionalHttps,
  note: z
    .string()
    .trim()
    .max(1000, "Notitie: maximaal 1000 tekens.")
    .transform((v) => (v === "" ? null : v)),
});

export const clipFields = z.object({
  title: z.string().trim().min(1, "Geef de clip een titel.").max(120, "Maximaal 120 tekens."),
  platform: z.enum(PLATFORMS, { message: "Kies een platform." }),
  campaignId: z.union([z.literal(""), z.uuid("Onbekende campagne.")]).transform((v) => (v === "" ? null : v)),
  url: optionalHttps,
  postedOn: isoDate,
  views: count("Views"),
  likes: count("Likes"),
  comments: count("Reacties"),
  shares: count("Shares"),
});

export const payoutFields = z.object({
  date: isoDate,
  amount: z.string().transform((value, ctx) => {
    const cents = parseBalance(value);
    if (cents === "invalid" || cents <= 0) {
      ctx.addIssue({ code: "custom", message: "Vul het ontvangen bedrag in, bv. 125,40." });
      return z.NEVER;
    }
    return cents;
  }),
  description: z.string().trim().min(1, "Geef een omschrijving, bv. Uitbetaling campagne X.").max(120, "Maximaal 120 tekens."),
});

export const clippingId = z.uuid();
