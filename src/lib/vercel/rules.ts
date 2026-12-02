/**
 * Pure regels voor de Vercel-koppeling (alleen lezen), los van netwerk en framework.
 * Alles wat van Vercel komt, wordt hier streng nagekeken voor we het tonen.
 */

export const PROJECT_ID_RE = /^prj_[A-Za-z0-9]{6,64}$/;
export const TEAM_ID_RE = /^team_[A-Za-z0-9]{6,64}$/;

export function isVercelProjectId(value: unknown): value is string {
  return typeof value === "string" && PROJECT_ID_RE.test(value);
}

export function isVercelTeamId(value: unknown): value is string {
  return typeof value === "string" && TEAM_ID_RE.test(value);
}

export type VercelProject = {
  id: string;
  name: string;
  framework: string | null;
  /** "eigenaar/naam" als het project aan GitHub gekoppeld is. */
  repo: string | null;
  /** https://… van de productie-site, als die er is. */
  productionUrl: string | null;
  /** Alle domeinen van de productie-site (eigen domeinen eerst), als klikbare https-adressen. Hooguit 10. */
  domains: string[];
  updatedAt: string | null;
};

export const DEPLOY_STATES = ["READY", "ERROR", "BUILDING", "QUEUED", "INITIALIZING", "CANCELED"] as const;
export type DeployState = (typeof DEPLOY_STATES)[number];

export const DEPLOY_STATE_LABEL: Record<DeployState, string> = {
  READY: "Online",
  ERROR: "Mislukt",
  BUILDING: "Bezig met bouwen",
  QUEUED: "In de wachtrij",
  INITIALIZING: "Start op",
  CANCELED: "Geannuleerd",
};

export type Deployment = {
  id: string;
  url: string | null;
  state: DeployState;
  createdAt: string | null;
  production: boolean;
  commitMessage: string | null;
  branch: string | null;
};

const HOST_RE = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const REPO_PART_RE = /^[A-Za-z0-9_.-]{1,100}$/;

/** Een kale hostnaam van Vercel ("x.vercel.app") → veilige https-URL, anders null. */
export function safeHostUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const host = value.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  return HOST_RE.test(host) && host.length <= 253 ? `https://${host.toLowerCase()}` : null;
}

function str(value: unknown, max = 200): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v) return null;
  return v.length > max ? `${v.slice(0, max - 1)}…` : v;
}

function isoFromMs(value: unknown): string | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

type RawProject = {
  id?: unknown;
  name?: unknown;
  framework?: unknown;
  updatedAt?: unknown;
  link?: { type?: unknown; org?: unknown; repo?: unknown } | null;
  alias?: Array<{ domain?: unknown }> | null;
  targets?: { production?: { alias?: unknown[]; url?: unknown } | null } | null;
};

/** Eén project uit het Vercel-antwoord. Onverwachte vorm → null. */
export function toVercelProject(raw: unknown): VercelProject | null {
  const p = raw as RawProject | null;
  if (!p || !isVercelProjectId(p.id) || typeof p.name !== "string") return null;
  const name = str(p.name, 100);
  if (!name) return null;

  let repo: string | null = null;
  if (p.link && p.link.type === "github" && typeof p.link.org === "string" && typeof p.link.repo === "string") {
    if (REPO_PART_RE.test(p.link.org) && REPO_PART_RE.test(p.link.repo)) repo = `${p.link.org}/${p.link.repo}`;
  }

  // Voorkeur: een eigen domein (zonder .vercel.app), dan de productie-alias, dan de productie-URL.
  const aliases = [
    ...(Array.isArray(p.targets?.production?.alias) ? p.targets!.production!.alias! : []),
    ...(Array.isArray(p.alias) ? p.alias.map((a) => a?.domain) : []),
  ]
    .map(safeHostUrl)
    .filter((u): u is string => u !== null);
  const unique = [...new Set(aliases)];
  const domains = [...unique.filter((u) => !u.endsWith(".vercel.app")), ...unique.filter((u) => u.endsWith(".vercel.app"))].slice(0, 10);
  const productionUrl = domains[0] ?? safeHostUrl(p.targets?.production?.url);

  return {
    id: p.id,
    name,
    framework: str(p.framework, 40),
    repo,
    productionUrl,
    domains: domains.length > 0 ? domains : productionUrl ? [productionUrl] : [],
    updatedAt: isoFromMs(p.updatedAt),
  };
}

/** Antwoord van GET /v9/projects → lijst, alfabetisch. */
export function parseProjectList(json: unknown): VercelProject[] | null {
  const list = (json as { projects?: unknown } | null)?.projects;
  if (!Array.isArray(list)) return null;
  return list
    .map(toVercelProject)
    .filter((p): p is VercelProject => p !== null)
    .sort((a, b) => a.name.localeCompare(b.name, "nl"));
}

/** Antwoord van GET /v6/deployments → deploys, nieuwste eerst. */
export function parseDeployments(json: unknown): Deployment[] | null {
  const list = (json as { deployments?: unknown } | null)?.deployments;
  if (!Array.isArray(list)) return null;
  const out: Deployment[] = [];
  for (const raw of list) {
    const d = raw as {
      uid?: unknown;
      url?: unknown;
      state?: unknown;
      readyState?: unknown;
      created?: unknown;
      createdAt?: unknown;
      target?: unknown;
      meta?: { githubCommitMessage?: unknown; githubCommitRef?: unknown } | null;
    };
    if (typeof d?.uid !== "string" || !/^dpl_[A-Za-z0-9]{6,64}$/.test(d.uid)) continue;
    const rawState = typeof d.state === "string" ? d.state : d.readyState;
    const state = (DEPLOY_STATES as readonly unknown[]).includes(rawState) ? (rawState as DeployState) : null;
    if (!state) continue;
    const message = str(d.meta?.githubCommitMessage, 400);
    out.push({
      id: d.uid,
      url: safeHostUrl(d.url),
      state,
      createdAt: isoFromMs(d.created ?? d.createdAt),
      production: d.target === "production",
      commitMessage: message ? (message.split(/\r?\n/)[0] ?? null) : null,
      branch: str(d.meta?.githubCommitRef, 100),
    });
  }
  return out.sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""));
}

export type DeployStats = { total: number; ready: number; failed: number; production: number };

/** Deploys van de laatste `days` dagen. */
export function deployStats(deploys: Deployment[], now: Date, days = 30): DeployStats {
  const since = now.getTime() - days * 86_400_000;
  const stats: DeployStats = { total: 0, ready: 0, failed: 0, production: 0 };
  for (const d of deploys) {
    if (!d.createdAt || Date.parse(d.createdAt) < since) continue;
    stats.total++;
    if (d.state === "READY") stats.ready++;
    if (d.state === "ERROR") stats.failed++;
    if (d.production) stats.production++;
  }
  return stats;
}

/** Vercel-projecten die nog aan geen enkel dashboard-project gekoppeld zijn. */
export function unlinkedProjects(all: VercelProject[], linkedIds: (string | null)[]): VercelProject[] {
  const linked = new Set(linkedIds.filter(Boolean));
  return all.filter((p) => !linked.has(p.id));
}

export function describeVercelStatus(status: number): string {
  if (status === 401 || status === 403) return "Vercel weigert de token: maak een nieuwe aan of controleer VERCEL_TEAM_ID.";
  if (status === 404) return "Vercel-project niet gevonden (verwijderd of ander team?).";
  if (status === 429) return "Even te veel vragen aan Vercel, probeer het straks opnieuw.";
  return "Vercel antwoordt niet zoals verwacht.";
}

/** Projectnaam voor het dashboard: hooguit 60 tekens. */
export function dashboardName(name: string): string {
  const v = name.trim();
  return v.length > 60 ? v.slice(0, 60).trimEnd() : v;
}
