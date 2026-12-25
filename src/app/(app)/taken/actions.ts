"use server";

import { revalidatePath } from "next/cache";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  createTaskSchema,
  taskId,
  taskTitle,
  toggleTaskSchema,
  updateTaskSchema,
} from "@/lib/tasks/schema";

/**
 * Alle wijzigingen aan taken. Enkel jouw eigen database, nooit een externe dienst.
 * Elke actie: gebruiker opnieuw controleren → invoer valideren → alleen eigen rijen.
 */

export type ActionResult = { ok: true } | { ok: false; error: string };

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";

function refresh() {
  revalidatePath("/");
  revalidatePath("/taken");
  revalidatePath("/projecten");
}

export async function createTask(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireFeature("tasks");
  const parsed = createTaskSchema.safeParse({
    title: formData.get("title") ?? "",
    dueDate: formData.get("dueDate") ?? "",
    projectId: formData.get("projectId") ?? "",
    priority: formData.get("priority") ?? "",
    repeat: formData.get("repeat") ?? "",
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };
  }

  const supabase = await createClient();
  const projectId = parsed.data.projectId;
  if (projectId) {
    // Alleen aan een eigen project koppelen.
    const { data: project } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (!project) return { ok: false, error: SAVE_FAILED };
  }
  const { error } = await supabase.from("tasks").insert({
    user_id: user.id,
    title: parsed.data.title,
    due_date: parsed.data.dueDate,
    ...(projectId ? { project_id: projectId } : {}),
    ...(parsed.data.priority ? { priority: parsed.data.priority } : {}),
    ...(parsed.data.repeat ? { repeat: parsed.data.repeat } : {}),
  });
  if (error) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function setTaskDone(
  id: string,
  done: boolean,
): Promise<ActionResult> {
  const user = await requireFeature("tasks");
  const parsed = toggleTaskSchema.safeParse({ id, done });
  if (!parsed.success) return { ok: false, error: SAVE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .update({ completed_at: parsed.data.done ? new Date().toISOString() : null })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function updateTask(
  id: string,
  title: string,
  dueDate: string,
  priority = "",
  repeat = "",
): Promise<ActionResult> {
  const user = await requireFeature("tasks");
  const parsed = updateTaskSchema.safeParse({ id, title, dueDate, priority, repeat });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .update({
      title: parsed.data.title,
      due_date: parsed.data.dueDate,
      priority: parsed.data.priority,
      repeat: parsed.data.repeat,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function addSubtask(parentId: string, title: string): Promise<ActionResult> {
  const user = await requireFeature("tasks");
  const parent = taskId.safeParse(parentId);
  const name = taskTitle.safeParse(title);
  if (!parent.success || !name.success) return { ok: false, error: name.error?.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { data: row } = await supabase
    .from("tasks")
    .select("project_id")
    .eq("id", parent.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!row) return { ok: false, error: SAVE_FAILED };
  const { error } = await supabase
    .from("tasks")
    .insert({ user_id: user.id, title: name.data, parent_id: parent.data, project_id: row.project_id });
  if (error) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function deleteTask(id: string): Promise<ActionResult> {
  const user = await requireFeature("tasks");
  const parsed = taskId.safeParse(id);
  if (!parsed.success) return { ok: false, error: SAVE_FAILED };

  const supabase = await createClient();
  // Eerst de subtaken, anders blijven ze als losse taken achter.
  const subs = await supabase.from("tasks").delete().eq("parent_id", parsed.data).eq("user_id", user.id);
  if (subs.error) return { ok: false, error: "Verwijderen mislukt. Probeer het opnieuw." };
  const { data, error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) {
    return { ok: false, error: "Verwijderen mislukt. Probeer het opnieuw." };
  }

  refresh();
  return { ok: true };
}
