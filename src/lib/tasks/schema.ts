import { z } from "zod";
import { isValidISODate } from "@/lib/dates";

export const taskTitle = z
  .string()
  .trim()
  .min(1, "Geef de taak een titel.")
  .max(200, "Maximaal 200 tekens.");

/** Leeg veld = geen deadline. Anders een echte datum in YYYY-MM-DD. */
export const taskDueDate = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : v))
  .refine((v) => v === null || isValidISODate(v), "Ongeldige datum.");

export const taskId = z.uuid();

/** Leeg veld = losse taak. Anders het id van een project. */
export const taskProjectId = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || z.uuid().safeParse(v).success, "Ongeldig project.");

/** Leeg = normaal / niet herhalen. */
export const taskPriority = z.enum(["", "hoog", "laag"]).optional().transform((v) => v || null);
export const taskRepeat = z.enum(["", "daily", "weekly", "monthly"]).optional().transform((v) => v || null);

export const createTaskSchema = z.object({
  title: taskTitle,
  dueDate: taskDueDate,
  projectId: taskProjectId,
  priority: taskPriority,
  repeat: taskRepeat,
});

export const updateTaskSchema = z.object({
  id: taskId,
  title: taskTitle,
  dueDate: taskDueDate,
  priority: taskPriority,
  repeat: taskRepeat,
});

export const toggleTaskSchema = z.object({
  id: taskId,
  done: z.boolean(),
});
