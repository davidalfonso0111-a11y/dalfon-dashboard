"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/lib/result";
import { linksToMove, mergeProjectFields, reorderIds } from "@/lib/projects/logic";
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
  mergeProjectsSchema,
  portfolioTextSchema,
  projectName,
} from "@/lib/projects/schema";
import { vercelProjectWithDeploys } from "@/lib/vercel/client";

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
/**
 * Een project ontstaat altijd uit een idee: naam en omschrijving komen uit het idee.
 * Optioneel meteen gekoppeld aan een Vercel-project (alleen de beheerder): dan komen
 * GitHub-repo en website-link uit Vercel zelf, opnieuw opgehaald op de server.
 */
export async function startProjectFromIdea(ideaId: string, scope: string, vercelId = ""): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsedId = idSchema.safeParse(ideaId);
  if (!parsedId.success) return { ok: false, error: "Onbekend idee." };
  const parsedVercel = vercelProjectId.safeParse(vercelId);
  if (!parsedVercel.success) return { ok: false, error: "Kies een Vercel-project uit de lijst." };
  if (parsedVercel.data && !user.isAdmin) return { ok: false, error: "Vercel koppelen kan alleen de beheerder." };

  let vercel: { id: string; repo: string | null; website: string | null } | null = null;
  if (parsedVercel.data) {
    const remote = await vercelProjectWithDeploys(parsedVercel.data);
    if (remote.state !== "ok") return { ok: false, error: remote.detail };
    const site = remote.data.project.productionUrl ? linkUrl.safeParse(remote.data.project.productionUrl) : null;
    vercel = { id: remote.data.project.id, repo: remote.data.project.repo, website: site?.success ? site.data : null };
  }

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
  const { data: created, error } = await supabase
    .from("projects")
    .insert({
      user_id: user.id,
      name,
      description: body,
      scope: scope === "external" ? "external" : "internal",
      idea_id: idea.id,
      vercel_project_id: vercel?.id ?? null,
      github_repo: vercel?.repo ?? null,
      sort_order: (last?.[0]?.sort_order ?? -1) + 1,
    })
    .select("id")
    .single();
  if (error || !created) {
    // 23505 = er bestaat al een project voor dit idee, of dit Vercel-project hangt al aan een ander project.
    if (error?.code === "23505") {
      return {
        ok: false,
        error: vercel ? "Van dit idee bestaat al een project, of dit Vercel-project is al gekoppeld." : "Van dit idee bestaat al een project.",
      };
    }
    return { ok: false, error: SAVE_FAILED };
  }

  if (vercel?.website) {
    const { error: linkError } = await supabase.from("project_links").insert({
      user_id: user.id,
      project_id: created.id,
      label: "Website",
      url: vercel.website,
      kind: "website",
      sort_order: 0,
    });
    if (linkError) console.error("Website-link bij nieuw project mislukt", { code: linkError.code });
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

/**
 * Een los project direct uit Vercel, zonder idee (alleen de beheerder: het is zijn token).
 * Naam, GitHub-repo en website komen uit Vercel zelf, opnieuw opgehaald op de server.
 * Een Vercel-project dat al aan een project hangt (ook na versmelten) kan niet nog eens.
 */
export async function startProjectFromVercel(vercelId: string, scope: string): Promise<ActionResult> {
  const user = await requireAdmin();
  const parsedVercel = vercelProjectId.safeParse(vercelId);
  if (!parsedVercel.success || !parsedVercel.data) return { ok: false, error: "Kies een Vercel-project uit de lijst." };

  const supabase = await createClient();
  const taken = "Dit Vercel-project hangt al aan een ander project.";
  const [{ data: direct, error: directError }, { data: extra, error: extraError }] = await Promise.all([
    supabase.from("projects").select("id").eq("user_id", user.id).eq("vercel_project_id", parsedVercel.data).limit(1),
    supabase.from("projects").select("id").eq("user_id", user.id).contains("extra_vercel_ids", [parsedVercel.data]).limit(1),
  ]);
  if (directError || extraError) return { ok: false, error: SAVE_FAILED };
  if (direct?.length || extra?.length) return { ok: false, error: taken };

  const remote = await vercelProjectWithDeploys(parsedVercel.data);
  if (remote.state !== "ok") return { ok: false, error: remote.detail };
  const project = remote.data.project;
  const name = projectName.safeParse(project.name.slice(0, 60));
  if (!name.success) return { ok: false, error: "Dit Vercel-project heeft geen bruikbare naam." };
  const site = project.productionUrl ? linkUrl.safeParse(project.productionUrl) : null;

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
      name: name.data,
      scope: scope === "external" ? "external" : "internal",
      idea_id: null,
      vercel_project_id: project.id,
      github_repo: project.repo,
      sort_order: (last?.[0]?.sort_order ?? -1) + 1,
    })
    .select("id")
    .single();
  if (error?.code === "23505") return { ok: false, error: taken };
  if (error || !created) return { ok: false, error: SAVE_FAILED };

  if (site?.success) {
    const { error: linkError } = await supabase.from("project_links").insert({
      user_id: user.id,
      project_id: created.id,
      label: "Website",
      url: site.data,
      kind: "website",
      sort_order: 0,
    });
    if (linkError) console.error("Website-link bij nieuw project mislukt", { code: linkError.code });
  }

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
    // Op verzoek: geld van/naar een project staat altijd onder Software en tools.
    category: "tools",
    source: "projects",
    project_id: parsed.data.projectId,
    description: parsed.data.description,
  });
  if (error) return { ok: false, error: SAVE_FAILED };

  // Alle pagina's met totalen (Overzicht, Financiën, Boekhouding, …) meteen opnieuw rekenen.
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Projecten versmelten tot één. Het gekozen project blijft (met zijn naam of een nieuwe);
 * links, boekhoudregels, alle Vercel-projecten, repo's en gegevens van de andere gaan ernaartoe,
 * daarna worden de andere verwijderd. Alleen jouw eigen projecten.
 */
export async function mergeProjects(keepId: string, otherIds: string[], newName = ""): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = mergeProjectsSchema.safeParse({ keepId, otherIds, newName: newName.trim() });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };
  const { keepId: keep, otherIds: others } = parsed.data;
  const ids = [keep, ...others];

  const supabase = await createClient();
  const fields =
    "id, github_repo, description, client, budget_cents, deadline, idea_id, vercel_project_id, progress, extra_vercel_ids, extra_github_repos";
  const { data: rows, error: readError } = await supabase.from("projects").select(fields).in("id", ids).eq("user_id", user.id);
  if (readError || !rows || rows.length !== ids.length) return { ok: false, error: "Onbekend project." };
  const byId = new Map(rows.map((r) => [r.id as string, r]));
  type Row = Parameters<typeof mergeProjectFields>[0];
  const merged = mergeProjectFields(
    byId.get(keep) as unknown as Row,
    others.map((o) => byId.get(o) as unknown as Row),
  );

  // 1. Boekhoudregels naar het overgebleven project.
  const { error: ledgerError } = await supabase
    .from("ledger_entries")
    .update({ project_id: keep })
    .in("project_id", others)
    .eq("user_id", user.id);
  if (ledgerError) return { ok: false, error: SAVE_FAILED };

  // 2. Links verplaatsen (dubbele URL's niet), achteraan in de lijst.
  const { data: links, error: linkError } = await supabase
    .from("project_links")
    .select("id, url, project_id, sort_order")
    .in("project_id", ids)
    .eq("user_id", user.id);
  if (linkError) return { ok: false, error: SAVE_FAILED };
  const keeperLinks = (links ?? []).filter((l) => l.project_id === keep);
  const otherLinks = (links ?? [])
    .filter((l) => l.project_id !== keep)
    .sort((a, b) => others.indexOf(a.project_id) - others.indexOf(b.project_id) || a.sort_order - b.sort_order);
  const { move } = linksToMove(keeperLinks, otherLinks);
  let order = Math.max(-1, ...keeperLinks.map((l) => l.sort_order as number));
  const moved = await Promise.all(
    move.map((l) =>
      supabase
        .from("project_links")
        .update({ project_id: keep, sort_order: ++order })
        .eq("id", l.id)
        .eq("user_id", user.id),
    ),
  );
  if (moved.some((r) => r.error)) return { ok: false, error: SAVE_FAILED };

  // 3. De andere projecten verwijderen (hun dubbele links gaan mee weg). Daarna is hun Vercel-koppeling vrij.
  const { error: deleteError } = await supabase.from("projects").delete().in("id", others).eq("user_id", user.id);
  if (deleteError) return { ok: false, error: SAVE_FAILED };

  // 4. Gegevens samengevoegd op het overgebleven project.
  const { error: updateError } = await supabase
    .from("projects")
    .update(parsed.data.newName ? { ...merged, name: parsed.data.newName } : merged)
    .eq("id", keep)
    .eq("user_id", user.id);
  if (updateError) return { ok: false, error: "Samengevoegd, maar niet alle gegevens zijn overgenomen. Kijk het project even na." };

  revalidatePath("/", "layout");
  return { ok: true };
}

/** Eigen portfoliotekst bewaren (leeg = terug naar het voorstel van het dashboard). */
export async function savePortfolioText(id: string, text: string): Promise<ActionResult> {
  const user = await requireFeature("projects");
  const parsed = portfolioTextSchema.safeParse({ id, text });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? SAVE_FAILED };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .update({ portfolio_text: parsed.data.text })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error || !data?.length) return { ok: false, error: SAVE_FAILED };

  revalidatePath("/projecten/portfolio");
  return { ok: true };
}
