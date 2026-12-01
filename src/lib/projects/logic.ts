import type { LinkKind } from "@/lib/status/check-rules";
import type { StatusCheck } from "@/lib/status/summary";
import type { CheckResult } from "@/lib/status/check-rules";

export type ProjectLink = {
  id: string;
  project_id: string;
  label: string;
  url: string;
  kind: LinkKind;
  sort_order: number;
  last_state: "ok" | "down" | null;
  last_status: number | null;
  last_checked_at: string | null;
  last_ok_at: string | null;
};

export type Project = {
  id: string;
  name: string;
  sort_order: number;
  github_repo: string | null;
  links: ProjectLink[];
};

/**
 * Nieuwe volgorde (lijst van id's) na een stap omhoog of omlaag.
 * Aan de rand van de lijst verandert er niets. Onbekend id → ongewijzigd.
 */
export function reorderIds(
  ids: string[],
  id: string,
  direction: "up" | "down",
): string[] {
  const from = ids.indexOf(id);
  if (from === -1) return ids;
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** "Courier API", of enkel de projectnaam als het onderdeel er al mee begint. */
export function linkTitle(projectName: string, linkLabel: string): string {
  return linkLabel.toLowerCase().startsWith(projectName.toLowerCase())
    ? linkLabel
    : `${projectName} ${linkLabel}`;
}

/** Korte weergave van een URL: "oronerotemse.be/admin/login". */
export function displayUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname === "/" ? "" : u.pathname.replace(/\/$/, "");
    return `${u.hostname}${path}`;
  } catch {
    return url;
  }
}

/** Zet controleresultaten om naar de invoer voor de statuszin op Vandaag. */
export function toStatusChecks(
  projects: Project[],
  results: Map<string, CheckResult>,
): StatusCheck[] {
  const checks: StatusCheck[] = [];
  for (const project of projects) {
    for (const link of project.links) {
      const result = results.get(link.id);
      checks.push({
        id: link.id,
        label: linkTitle(project.name, link.label),
        // Ontbrekend resultaat = onbekend, nooit "ok".
        state: result ? result.state : "unknown",
        checkedAt: result ? result.checkedAt : null,
      });
    }
  }
  return checks;
}
