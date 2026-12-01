"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import {
  createManagedUser,
  deleteManagedUser,
  resetManagedPassword,
  setManagedFeatures,
} from "@/lib/admin/users";
import { featuresFromForm } from "@/lib/admin/logic";
import type { ActionResult } from "@/lib/result";

function refresh() {
  revalidatePath("/gebruikers");
}

export async function createUser(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const result = await createManagedUser(
    String(formData.get("email") ?? ""),
    String(formData.get("password") ?? ""),
    featuresFromForm(formData),
  );
  if (result.ok) refresh();
  return result;
}

export async function updateUserFeatures(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  const result = await setManagedFeatures(String(formData.get("id") ?? ""), featuresFromForm(formData));
  if (result.ok) refresh();
  return result;
}

export async function resetUserPassword(formData: FormData): Promise<ActionResult> {
  await requireAdmin();
  return resetManagedPassword(String(formData.get("id") ?? ""), String(formData.get("password") ?? ""));
}

export async function deleteUser(id: string): Promise<ActionResult> {
  await requireAdmin();
  const result = await deleteManagedUser(id);
  if (result.ok) refresh();
  return result;
}
