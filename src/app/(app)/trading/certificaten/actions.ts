"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import {
  CERT_BUCKET,
  detectImage,
  imagePath,
  isOwnPath,
  MAX_IMAGE_BYTES,
} from "@/lib/certificates/image";
import { certId, createCertSchema, updateCertSchema } from "@/lib/certificates/schema";

/**
 * Alle wijzigingen aan je certificaten. Enkel jouw eigen database en jouw eigen privé-map in
 * Storage. Elke actie: gebruiker opnieuw controleren → invoer valideren → alleen eigen rijen.
 */

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";
const DELETE_FAILED = "Verwijderen mislukt. Probeer het opnieuw.";
const IMAGE_FAILED = "De afbeelding kon niet worden opgeslagen. Gebruik een JPG, PNG of WEBP tot 3 MB.";

function refresh() {
  revalidatePath("/trading/certificaten");
}

function firstIssue(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? SAVE_FAILED;
}

type Supabase = Awaited<ReturnType<typeof createClient>>;
type Upload = { path: string } | { error: string } | null;

async function storeImage(
  supabase: Supabase,
  userId: string,
  rowId: string,
  value: FormDataEntryValue | null,
): Promise<Upload> {
  if (!(value instanceof File) || value.size === 0) return null;
  if (value.size > MAX_IMAGE_BYTES) return { error: IMAGE_FAILED };

  const bytes = new Uint8Array(await value.arrayBuffer());
  const kind = detectImage(bytes);
  if (!kind) return { error: IMAGE_FAILED };

  const path = imagePath(userId, rowId, randomUUID(), kind.ext);
  const { error } = await supabase.storage
    .from(CERT_BUCKET)
    .upload(path, bytes, { contentType: kind.mime, upsert: false });
  if (error) return { error: IMAGE_FAILED };
  return { path };
}

async function removeImage(supabase: Supabase, userId: string, path: string | null) {
  if (!path || !isOwnPath(path, userId)) return;
  const { error } = await supabase.storage.from(CERT_BUCKET).remove([path]);
  if (error) console.error("Afbeelding verwijderen mislukt", { message: error.message });
}

export async function createCertificate(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsed = createCertSchema.safeParse({
    title: formData.get("title") ?? "",
    date: formData.get("date") ?? "",
    body: formData.get("body") ?? "",
  });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const id = randomUUID();

  const upload = await storeImage(supabase, user.id, id, formData.get("image"));
  if (upload && "error" in upload) return { ok: false, error: upload.error };

  const { error } = await supabase.from("certificates").insert({
    id,
    user_id: user.id,
    title: parsed.data.title,
    cert_date: parsed.data.date,
    body: parsed.data.body,
    image_path: upload?.path ?? null,
  });
  if (error) {
    await removeImage(supabase, user.id, upload?.path ?? null);
    return { ok: false, error: SAVE_FAILED };
  }

  refresh();
  return { ok: true };
}

export async function updateCertificate(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsed = updateCertSchema.safeParse({
    id: formData.get("id") ?? "",
    title: formData.get("title") ?? "",
    date: formData.get("date") ?? "",
    body: formData.get("body") ?? "",
  });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data: current, error: readError } = await supabase
    .from("certificates")
    .select("id, image_path")
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (readError || !current) return { ok: false, error: SAVE_FAILED };

  const oldPath = (current.image_path as string | null) ?? null;
  const upload = await storeImage(supabase, user.id, parsed.data.id, formData.get("image"));
  if (upload && "error" in upload) return { ok: false, error: upload.error };

  const dropImage = formData.get("removeImage") === "1";
  let nextPath = oldPath;
  if (upload) nextPath = upload.path;
  else if (dropImage) nextPath = null;

  const { data, error } = await supabase
    .from("certificates")
    .update({
      title: parsed.data.title,
      cert_date: parsed.data.date,
      body: parsed.data.body,
      image_path: nextPath,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) {
    await removeImage(supabase, user.id, upload?.path ?? null);
    return { ok: false, error: SAVE_FAILED };
  }

  if (nextPath !== oldPath) await removeImage(supabase, user.id, oldPath);

  refresh();
  return { ok: true };
}

export async function deleteCertificate(id: string): Promise<ActionResult> {
  const user = await requireFeature("trading");
  const parsed = certId.safeParse(id);
  if (!parsed.success) return { ok: false, error: DELETE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("certificates")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id, image_path");
  if (error || !data?.length) return { ok: false, error: DELETE_FAILED };

  await removeImage(supabase, user.id, (data[0].image_path as string | null) ?? null);

  refresh();
  return { ok: true };
}
