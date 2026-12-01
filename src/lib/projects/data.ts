import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { LoadResult } from "@/lib/result";
import type { Project, ProjectLink } from "./logic";

const LINK_COLUMNS =
  "id, project_id, label, url, kind, sort_order, last_state, last_status, last_checked_at, last_ok_at";

/** Alle projecten met hun onderdelen, in jouw volgorde. Faalt zichtbaar, nooit stil. */
export async function loadProjects(): Promise<LoadResult<Project[]>> {
  const user = await requireFeature("projects");
  const supabase = await createClient();

  const [projects, links] = await Promise.all([
    supabase
      .from("projects")
      .select("id, name, sort_order, github_repo")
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
  ]);

  if (projects.error || links.error) {
    console.error("Projecten laden mislukt", {
      projects: projects.error?.code,
      links: links.error?.code,
    });
    return { ok: false };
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
      links: byProject.get(p.id as string) ?? [],
    })),
  };
}
