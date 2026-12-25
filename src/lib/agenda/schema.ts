import { z } from "zod";
import { isValidISODate } from "@/lib/dates";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const optionalTime = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || TIME_RE.test(v), "Ongeldige tijd.");

export const eventId = z.uuid();

/** Leeg = geen melding. Anders het aantal minuten vooraf (0 tot en met 7 dagen). */
const remind = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v)))
  .refine((v) => v === null || (Number.isInteger(v) && v >= 0 && v <= 10080), "Ongeldige melding.");

const eventFields = z.object({
  title: z.string().trim().min(1, "Geef het een titel.").max(200, "Maximaal 200 tekens."),
  kind: z.enum(["afspraak", "herinnering"]),
  date: z.string().trim().refine(isValidISODate, "Kies een geldige datum."),
  time: optionalTime,
  endTime: optionalTime,
  allDay: z.boolean(),
  notes: z
    .string()
    .trim()
    .max(1000, "Maximaal 1000 tekens.")
    .transform((v) => (v === "" ? null : v)),
  remind,
  repeat: z.enum(["", "daily", "weekly", "monthly", "yearly"]).optional().transform((v) => v || null),
});

function check(
  value: z.infer<typeof eventFields>,
  ctx: z.RefinementCtx,
) {
  // Een herinnering heeft altijd een tijdstip; een afspraak mag de hele dag duren.
  const allDay = value.kind === "afspraak" && value.allDay;
  if (!allDay && value.time === null) {
    ctx.addIssue({ code: "custom", path: ["time"], message: "Kies een tijd." });
  }
  if (!allDay && value.endTime !== null && value.time !== null && value.endTime < value.time) {
    ctx.addIssue({ code: "custom", path: ["endTime"], message: "Het einde ligt voor het begin." });
  }
}

export const createEventSchema = eventFields.superRefine(check);
export const updateEventSchema = eventFields.extend({ id: eventId }).superRefine(check);
