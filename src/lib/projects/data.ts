import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import { clampProgress, type Project, type ProjectLink } from "./logic";

const LINK_COLUMNS =
  "id, project_id, label, url, kind, sort_order, last_state, last_status, last_checked_at, last_ok_at";

/** Alle projecten met hun onderdelen, in jouw volgorde. Faalt zichtbaar, nooit stil. */
export async function loadProjects(): Promise<LoadResult<Project[]>> {
  const user = await requireFeature("projects");
  const supabase = await createClient();

  const [projects, links, income] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, sort_order, github_repo, description, scope, status, progress, client, budget_cents, deadline, idea_id, vercel_project_id, extra_vercel_ids, extra_github_repos, portfolio_text, finished_on, created_at")
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(200),
    supabase
      .from("project_links")
      .select(LINK_COLUMNS)
      .eq("user_id", user.id)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(1000),
    supabase
      .from("ledger_entries")
      .select("project_id, amount_cents")
      .eq("user_id", user.id)
      .not("project_id", "is", null)
      .limit(5000),
  ]);

  if (projects.error || links.error) {
    console.error("Projecten laden mislukt", {
      projects: projects.error?.code,
      links: links.error?.code,
    });
    return { ok: false };
  }

  // Verdiensten per project. Lukt dit niet, dan tonen we de projecten toch (verdiend = 0).
  const earned = new Map<string, number>();
  if (income.error) console.error("Projectverdiensten laden mislukt", { code: income.error.code });
  for (const row of income.data ?? []) {
    const pid = row.project_id as string;
    earned.set(pid, (earned.get(pid) ?? 0) + Number(row.amount_cents));
  }

  const byProject = new Map<string, ProjectLink[]>();
  for (const link of links.data as ProjectLink[]) {
    const list = byProject.get(link.project_id) ?? [];
    list.push(link);
    byProject.set(link.project_id, list);
  }

  return {
    ok: true,
    data: (projects.data ?? []).map((p) => ({
      id: p.id as string,
      name: p.name as string,
      sort_order: p.sort_order as number,
      github_repo: user.isAdmin ? ((p.github_repo as string | null) ?? null) : null,
      description: (p.description as string | null) ?? null,
      scope: p.scope === "external" ? "external" : "internal",
      status: p.status === "paused" || p.status === "done" ? p.status : "active",
      progress: clampProgress(p.progress),
      client: (p.client as string | null) ?? null,
      budget_cents: p.budget_cents === null || p.budget_cents === undefined ? null : Number(p.budget_cents),
      deadline: (p.deadline as string | null) ?? null,
      idea_id: (p.idea_id as string | null) ?? null,
      created_at: (p.created_at as string) ?? "",
      vercel_project_id: user.isAdmin ? ((p.vercel_project_id as string | null) ?? null) : null,
      extra_vercel_ids: user.isAdmin && Array.isArray(p.extra_vercel_ids) ? (p.extra_vercel_ids as string[]) : [],
      portfolio_text: (p.portfolio_text as string | null) ?? null,
      finished_on: (p.finished_on as string | null) ?? null,
      extra_github_repos: user.isAdmin && Array.isArray(p.extra_github_repos) ? (p.extra_github_repos as string[]) : [],
      earned_cents: earned.get(p.id as string) ?? 0,
      links: byProject.get(p.id as string) ?? [],
    })),
  };
}
