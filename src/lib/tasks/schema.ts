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

export const createTaskSchema = z.object({
  title: taskTitle,
  dueDate: taskDueDate,
});

export const updateTaskSchema = z.object({
  id: taskId,
  title: taskTitle,
  dueDate: taskDueDate,
});

export const toggleTaskSchema = z.object({
  id: taskId,
  done: z.boolean(),
});
