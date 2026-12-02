import "server-only";
import { getAuthorizedUser } from "@/lib/auth";
import { vercelTeamId, vercelToken } from "@/lib/env";
import {
  describeVercelStatus,
  isVercelProjectId,
  parseDeployments,
  parseProjectList,
  toVercelProject,
  type Deployment,
  type VercelProject,
} from "./rules";

const TIMEOUT_MS = 6000;
const MAX_BYTES = 2_000_000;

export type VercelResult<T> = { state: "ok"; data: T } | { state: "off" | "error"; detail: string };

/**
 * Enige plek die met Vercel praat, en alleen om te LEZEN:
 * - uitsluitend GET naar api.vercel.com: de projectlijst, één project en zijn deploys
 * - geen body, redirects worden niet gevolgd
 * - de token komt alleen uit de server-omgeving (VERCEL_API_TOKEN), nooit uit invoer, en gaat nooit naar de browser
 */
async function vercelGet(path: string): Promise<{ ok: true; json: unknown } | { ok: false; detail: string; off?: boolean }> {
  // De token is van de beheerder: andere gebruikers kunnen er nooit iets mee opvragen.
  const viewer = await getAuthorizedUser();
  if (!viewer?.isAdmin) return { ok: false, detail: "Alleen voor de beheerder", off: true };

  const token = vercelToken();
  if (!token) return { ok: false, detail: "VERCEL_API_TOKEN ontbreekt in Vercel", off: true };

  const team = vercelTeamId();
  const sep = path.includes("?") ? "&" : "?";
  const endpoint = `https://api.vercel.com${path}${team ? `${sep}teamId=${encodeURIComponent(team)}` : ""}`;

  try {
    const response = await fetch(endpoint, {
      method: "GET",
      redirect: "manual",
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        accept: "application/json",
        "user-agent": "DalfonDashboard-ReadOnly/1.0",
        authorization: `Bearer ${token}`,
      },
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return { ok: false, detail: describeVercelStatus(response.status) };
    }
    const text = await response.text();
    if (text.length > MAX_BYTES) return { ok: false, detail: "Antwoord van Vercel is te groot" };
    return { ok: true, json: JSON.parse(text) };
  } catch {
    return { ok: false, detail: "Vercel niet bereikbaar" };
  }
}

/** Al je Vercel-projecten (hooguit 100). */
export async function listVercelProjects(): Promise<VercelResult<VercelProject[]>> {
  const r = await vercelGet("/v9/projects?limit=100");
  if (!r.ok) return { state: r.off ? "off" : "error", detail: r.detail };
  const list = parseProjectList(r.json);
  return list ? { state: "ok", data: list } : { state: "error", detail: "Antwoord van Vercel niet begrepen" };
}

/** Eén Vercel-project met zijn laatste 20 deploys. */
export async function vercelProjectWithDeploys(
  projectId: string,
): Promise<VercelResult<{ project: VercelProject; deployments: Deployment[] }>> {
  if (!isVercelProjectId(projectId)) return { state: "error", detail: "Ongeldig Vercel-project" };
  const id = encodeURIComponent(projectId);
  const [p, d] = await Promise.all([
    vercelGet(`/v9/projects/${id}`),
    vercelGet(`/v6/deployments?projectId=${id}&limit=20`),
  ]);
  if (!p.ok) return { state: p.off ? "off" : "error", detail: p.detail };
  const project = toVercelProject(p.json);
  if (!project) return { state: "error", detail: "Antwoord van Vercel niet begrepen" };
  const deployments = d.ok ? (parseDeployments(d.json) ?? []) : [];
  return { state: "ok", data: { project, deployments } };
}
