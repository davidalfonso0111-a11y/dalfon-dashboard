"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import { reorderIds } from "@/lib/projects/logic";
import { monthOf } from "@/lib/ledger/logic";
import {
  addLinkSchema,
  createProjectSchema,
  id as idSchema,
  moveProjectSchema,
  progressSchema,
  projectDetailsSchema,
  projectIncomeSchema,
  renameProjectSchema,
  setRepoSchema,
  setVercelSchema,
  updateLinkSchema,
  vercelProjectId,
  linkUrl,
} from "@/lib/projects/schema";
import { vercelProjectWithDeploys } from "@/lib/vercel/client";
import { dashboardName } from "@/lib/vercel/rules";

/**
 * Beheer van je eigen projecten en onderdelen. Alleen jouw database:
 * deze acties schrijven nooit naar GitHub, Vercel, Railway of n8n (Vercel wordt enkel gelezen bij importeren).
 * Elke actie: gebruiker opnieuw controleren → invoer valideren → alleen eigen rijen.
 */

const SAVE_FAILED = "Opslaan mislukt. Probeer het opnieuw.";
const DELETE_FAILED = "Verwijderen mislukt. Probeer het opnieuw.";

function refresh() {
  revalidatePath("/");
  revalidatePath("/projecten");
  revalidatePath("/ideeen");
}

function firstIssue(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? SAVE_FAILED;
}

export async function createProject(
  _prev: ActionResult | null,
  formData: FormData,
): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = createProjectSchema.safeParse({
    name: formData.get("name") ?? "",
    scope: formData.get("scope") ?? "internal",
  });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data: last, error: lastError } = await supabase
    .from("projects")
    .select("sort_order")
    .eq("user_id", user.id)
    .order("sort_order", { ascending: false })
    .limit(1);
  if (lastError) return { ok: false, error: SAVE_FAILED };

  const { error } = await supabase.from("projects").insert({
    user_id: user.id,
    name: parsed.data.name,
    scope: parsed.data.scope,
    sort_order: (last?.[0]?.sort_order ?? -1) + 1,
  });
  if (error) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function renameProject(id: string, name: string): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = renameProjectSchema.safeParse({ id, name });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .update({ name: parsed.data.name })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function moveProject(
  id: string,
  direction: "up" | "down",
): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = moveProjectSchema.safeParse({ id, direction });
  if (!parsed.success) return { ok: false, error: SAVE_FAILED };

  const supabase = await createClient();
  const { data: rows, error } = await supabase
    .from("projects")
    .select("id, sort_order")
    .eq("user_id", user.id)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });
  if (error || !rows) return { ok: false, error: SAVE_FAILED };

  const before = rows.map((r) => r.id as string);
  const after = reorderIds(before, parsed.data.id, parsed.data.direction);

  // Alleen de rijen wijzigen waarvan de positie echt verandert.
  const changes = after
    .map((rowId, index) => ({ rowId, index }))
    .filter(({ rowId, index }) => {
      const current = rows.find((r) => r.id === rowId);
      return current?.sort_order !== index;
    });

  const results = await Promise.all(
    changes.map(({ rowId, index }) =>
      supabase
        .from("projects")
        .update({ sort_order: index })
        .eq("id", rowId)
        .eq("user_id", user.id),
    ),
  );
  if (results.some((r) => r.error)) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function deleteProject(id: string): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, error: DELETE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: DELETE_FAILED };

  refresh();
  return { ok: true };
}

export async function addLink(
  projectId: string,
  label: string,
  url: string,
  kind: string,
): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = addLinkSchema.safeParse({ projectId, label, url, kind });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", parsed.data.projectId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!project) return { ok: false, error: SAVE_FAILED };

  const { data: last, error: lastError } = await supabase
    .from("project_links")
    .select("sort_order")
    .eq("project_id", parsed.data.projectId)
    .eq("user_id", user.id)
    .order("sort_order", { ascending: false })
    .limit(1);
  if (lastError) return { ok: false, error: SAVE_FAILED };

  const { error } = await supabase.from("project_links").insert({
    user_id: user.id,
    project_id: parsed.data.projectId,
    label: parsed.data.label,
    url: parsed.data.url,
    kind: parsed.data.kind,
    sort_order: (last?.[0]?.sort_order ?? -1) + 1,
  });
  if (error) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function updateLink(
  id: string,
  label: string,
  url: string,
  kind: string,
): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = updateLinkSchema.safeParse({ id, label, url, kind });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_links")
    .update({
      label: parsed.data.label,
      url: parsed.data.url,
      kind: parsed.data.kind,
      // Een nieuw adres betekent: oud controleresultaat is niet meer geldig.
      last_state: null,
      last_status: null,
      last_checked_at: null,
      last_ok_at: null,
    })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

export async function deleteLink(id: string): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) return { ok: false, error: DELETE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("project_links")
    .delete()
    .eq("id", parsed.data)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: DELETE_FAILED };

  refresh();
  return { ok: true };
}

export async function setProjectRepo(id: string, repo: string): Promise<ActionResult> {
  // GitHub-koppeling gebruikt het token van de beheerder: alleen voor hem.
  const user = await requireAdmin();
  const parsed = setRepoSchema.safeParse({ id, repo });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .update({ github_repo: parsed.data.repo })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

/** Koppel een project aan een Vercel-project (of ontkoppel met leeg). Alleen de beheerder: het is zijn token. */
export async function setProjectVercel(id: string, vercelId: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = setVercelSchema.safeParse({ id, vercelId });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .update({ vercel_project_id: parsed.data.vercelId })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error?.code === "23505") return { ok: false, error: "Dit Vercel-project hangt al aan een ander project." };
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

/**
 * Nieuw project uit Vercel: naam, GitHub-repo en website-link komen uit Vercel zelf
 * (opnieuw opgehaald op de server, nooit uit het formulier).
 */
export async function importVercelProject(vercelId: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsed = vercelProjectId.safeParse(vercelId);
  if (!parsed.success || !parsed.data) return { ok: false, error: "Kies een Vercel-project." };

  const remote = await vercelProjectWithDeploys(parsed.data);
  if (remote.state !== "ok") return { ok: false, error: remote.detail };
  const v = remote.data.project;

  const supabase = await createClient();
  const { data: last, error: lastError } = await supabase
    .from("projects")
    .select("sort_order")
    .eq("user_id", user.id)
    .order("sort_order", { ascending: false })
    .limit(1);
  if (lastError) return { ok: false, error: SAVE_FAILED };

  const { data: created, error } = await supabase
    .from("projects")
    .insert({
      user_id: user.id,
      name: dashboardName(v.name),
      scope: "internal",
      vercel_project_id: v.id,
      github_repo: v.repo,
      sort_order: (last?.[0]?.sort_order ?? -1) + 1,
    })
    .select("id")
    .single();
  if (error?.code === "23505") return { ok: false, error: "Dit Vercel-project is al geïmporteerd." };
  if (error || !created) return { ok: false, error: SAVE_FAILED };

  const website = v.productionUrl ? linkUrl.safeParse(v.productionUrl) : null;
  if (website?.success) {
    const { error: linkError } = await supabase.from("project_links").insert({
      user_id: user.id,
      project_id: created.id,
      label: "Website",
      url: website.data,
      kind: "website",
      sort_order: 0,
    });
    if (linkError) console.error("Website-link bij import mislukt", { code: linkError.code });
  }

  refresh();
  return { ok: true };
}

/** Details van een project: omschrijving, intern/extern, status, klant, budget en deadline. */
export async function updateProjectDetails(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = projectDetailsSchema.safeParse({
    id: formData.get("id"),
    description: formData.get("description") ?? "",
    scope: formData.get("scope") ?? "",
    status: formData.get("status") ?? "",
    client: formData.get("client") ?? "",
    budget: formData.get("budget") ?? "",
    deadline: formData.get("deadline") ?? "",
  });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const { id: projectId, budget, ...rest } = parsed.data;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .update({
      ...rest,
      budget_cents: budget,
      // Afgerond = 100 %.
      ...(rest.status === "done" ? { progress: 100 } : {}),
    })
    .eq("id", projectId)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

/** Voortgang instellen met de schuifbalk (0–100). */
export async function setProjectProgress(id: string, progress: number): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = progressSchema.safeParse({ id, progress });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .update({ progress: parsed.data.progress })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  refresh();
  return { ok: true };
}

/** Een idee omzetten in een project. Het idee krijgt de status "Uitgewerkt". */
export async function startProjectFromIdea(ideaId: string, scope: string): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsedId = idSchema.safeParse(ideaId);
  if (!parsedId.success) return { ok: false, error: "Onbekend idee." };

  const supabase = await createClient();
  const { data: idea, error: ideaError } = await supabase
    .from("ideas")
    .select("id, title, body")
    .eq("id", parsedId.data)
    .eq("user_id", user.id)
    .maybeSingle();
  if (ideaError || !idea) return { ok: false, error: "Dit idee bestaat niet (meer)." };

  const { data: last, error: lastError } = await supabase
    .from("projects")
    .select("sort_order")
    .eq("user_id", user.id)
    .order("sort_order", { ascending: false })
    .limit(1);
  if (lastError) return { ok: false, error: SAVE_FAILED };

  const name = String(idea.title).trim().slice(0, 60);
  const body = idea.body ? String(idea.body).slice(0, 2000) : null;
  const { error } = await supabase.from("projects").insert({
    user_id: user.id,
    name,
    description: body,
    scope: scope === "external" ? "external" : "internal",
    idea_id: idea.id,
    sort_order: (last?.[0]?.sort_order ?? -1) + 1,
  });
  if (error) {
    // 23505 = er bestaat al een project voor dit idee.
    return { ok: false, error: error.code === "23505" ? "Van dit idee bestaat al een project." : SAVE_FAILED };
  }

  await supabase
    .from("ideas")
    .update({ status: "developed" })
    .eq("id", idea.id)
    .eq("user_id", user.id)
    .eq("status", "new");

  refresh();
  return { ok: true };
}

/** Inkomst (of kost) voor een project: komt in de Boekhouding met bron Projecten. */
export async function addProjectIncome(formData: FormData): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = projectIncomeSchema.safeParse({
    projectId: formData.get("projectId"),
    date: formData.get("date") ?? "",
    amount: formData.get("amount") ?? "",
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) return { ok: false, error: firstIssue(parsed.error) };

  const supabase = await createClient();
  // Alleen voor je eigen project.
  const { data: project } = await supabase
    .from("projects")
    .select("id")
    .eq("id", parsed.data.projectId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!project) return { ok: false, error: "Onbekend project." };

  const { error } = await supabase.from("ledger_entries").insert({
    user_id: user.id,
    entry_date: parsed.data.date,
    entry_month: monthOf(parsed.data.date),
    amount_cents: parsed.data.amount,
    category: parsed.data.amount > 0 ? "project_income" : "other",
    source: "projects",
    project_id: parsed.data.projectId,
    description: parsed.data.description,
  });
  if (error) return { ok: false, error: SAVE_FAILED };

  refresh();
  revalidatePath("/boekhouding");
  revalidatePath("/financien");
  return { ok: true };
}
