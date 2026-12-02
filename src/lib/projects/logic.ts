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

export const PROJECT_SCOPES = ["internal", "external"] as const;
export type ProjectScope = (typeof PROJECT_SCOPES)[number];
export const SCOPE_LABEL: Record<ProjectScope, string> = { internal: "Intern", external: "Extern" };

export const PROJECT_STATUSES = ["active", "paused", "done"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];
export const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  active: "Bezig",
  paused: "Gepauzeerd",
  done: "Afgerond",
};

export type Project = {
  id: string;
  name: string;
  sort_order: number;
  github_repo: string | null;
  description: string | null;
  scope: ProjectScope;
  status: ProjectStatus;
  /** 0–100, zelf ingesteld. */
  progress: number;
  client: string | null;
  /** Verwachte opbrengst in eurocent. */
  budget_cents: number | null;
  deadline: string | null;
  idea_id: string | null;
  /** Wanneer het project aangemaakt werd (ISO-tijd). */
  created_at: string;
  /** Gekoppeld Vercel-project ("prj_…"), alleen zichtbaar voor de beheerder. */
  vercel_project_id: string | null;
  /** Na samenvoegen: de andere Vercel-projecten en GitHub-repo's (alleen beheerder). */
  extra_vercel_ids: string[];
  extra_github_repos: string[];
  /** Eigen portfoliotekst (null = voorstel van het dashboard). */
  portfolio_text: string | null;
  /** Wanneer het project afgerond werd (YYYY-MM-DD). */
  finished_on: string | null;
  /** Netto verdiend (boekhoudregels gekoppeld aan dit project), in eurocent. */
  earned_cents: number;
  links: ProjectLink[];
};

/** Voortgang altijd een geheel getal tussen 0 en 100. */
export function clampProgress(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export type ProjectView = "all" | "internal" | "external" | "done";

/** Filter voor de tabs: afgeronde projecten staan apart. */
export function filterProjects(projects: Project[], view: ProjectView): Project[] {
  if (view === "done") return projects.filter((p) => p.status === "done");
  const open = projects.filter((p) => p.status !== "done");
  return view === "all" ? open : open.filter((p) => p.scope === view);
}

export function parseView(value: unknown): ProjectView {
  return value === "internal" || value === "external" || value === "done" ? value : "all";
}

export type ProjectStats = {
  active: number;
  averageProgress: number;
  earnedCents: number;
  /** Nog te verdienen: budget min verdiend, voor projecten die niet afgerond zijn. */
  pipelineCents: number;
  internal: number;
  external: number;
  done: number;
};

export function projectStats(projects: Project[]): ProjectStats {
  const open = projects.filter((p) => p.status !== "done");
  const active = projects.filter((p) => p.status === "active");
  return {
    active: active.length,
    averageProgress: active.length
      ? Math.round(active.reduce((s, p) => s + p.progress, 0) / active.length)
      : 0,
    earnedCents: projects.reduce((s, p) => s + p.earned_cents, 0),
    pipelineCents: open.reduce((s, p) => s + Math.max(0, (p.budget_cents ?? 0) - Math.max(0, p.earned_cents)), 0),
    internal: open.filter((p) => p.scope === "internal").length,
    external: open.filter((p) => p.scope === "external").length,
    done: projects.length - open.length,
  };
}

/** Ideeën die nog geen project zijn (en niet geschrapt): de voorgestelde projecten. */
export function suggestedIdeas<T extends { id: string; status: string; created_at: string }>(
  ideas: T[],
  projects: Pick<Project, "idea_id">[],
): T[] {
  const linked = new Set(projects.map((p) => p.idea_id).filter(Boolean));
  return ideas
    .filter((i) => i.status !== "dropped" && !linked.has(i.id))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

/** "nog 5 dagen", "vandaag", "3 dagen te laat". Null zonder deadline. */
export function deadlineLabel(deadline: string | null, today: string): { text: string; late: boolean } | null {
  if (!deadline) return null;
  const ms = Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
  const days = Math.round(ms / 86_400_000);
  if (days === 0) return { text: "deadline vandaag", late: false };
  if (days > 0) return { text: days === 1 ? "nog 1 dag" : `nog ${days} dagen`, late: false };
  return { text: days === -1 ? "1 dag te laat" : `${-days} dagen te laat`, late: true };
}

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

const MONTHS_NL = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];

/**
 * Een zoekwoord als datum lezen: "2026", "2026-12", "2026-12-02", "02-12-2026", "2/12", "12/2026",
 * of een maandnaam ("dec", "december"). Geeft een voorvoegsel voor YYYY-MM-DD of een maand-suffix "-MM".
 */
export function dateTerm(term: string): { prefix: string } | { month: string } | null {
  const t = term.trim().toLowerCase();
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/))) {
    const [, y, mo, d] = m;
    if (mo && (Number(mo) < 1 || Number(mo) > 12)) return null;
    return { prefix: [y, mo?.padStart(2, "0"), d?.padStart(2, "0")].filter(Boolean).join("-") };
  }
  if ((m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/))) {
    const [, d, mo, y] = m;
    return { prefix: `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}` };
  }
  if ((m = t.match(/^(\d{1,2})[-/.](\d{4})$/))) {
    const [, mo, y] = m;
    if (Number(mo) < 1 || Number(mo) > 12) return null;
    return { prefix: `${y}-${mo.padStart(2, "0")}` };
  }
  if ((m = t.match(/^(\d{1,2})[-/.](\d{1,2})$/))) {
    const [, d, mo] = m;
    if (Number(mo) < 1 || Number(mo) > 12) return null;
    return { month: `-${mo.padStart(2, "0")}-${d.padStart(2, "0")}` };
  }
  if (t.length >= 3) {
    const i = MONTHS_NL.findIndex((name) => name.startsWith(t));
    if (i >= 0) return { month: `-${String(i + 1).padStart(2, "0")}-` };
  }
  return null;
}

function matchesDate(date: string | null, term: { prefix: string } | { month: string }): boolean {
  if (!date) return false;
  const d = date.slice(0, 10);
  return "prefix" in term ? d.startsWith(term.prefix) : d.slice(4).startsWith(term.month);
}

/**
 * Zoeken op naam (ook klant en omschrijving) of datum (aangemaakt of deadline).
 * Alle woorden moeten passen. Leeg = alles.
 */
export function searchProjects<T extends Pick<Project, "name" | "client" | "description" | "created_at" | "deadline">>(
  projects: T[],
  query: string,
): T[] {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  if (terms.length === 0) return projects;
  return projects.filter((p) =>
    terms.every((term) => {
      const text = `${p.name} ${p.client ?? ""} ${p.description ?? ""}`.toLowerCase();
      if (text.includes(term)) return true;
      const date = dateTerm(term);
      return date ? matchesDate(p.created_at, date) || matchesDate(p.deadline, date) : false;
    }),
  );
}

type MergeFields = Pick<
  Project,
  | "github_repo"
  | "description"
  | "client"
  | "budget_cents"
  | "deadline"
  | "idea_id"
  | "vercel_project_id"
  | "progress"
  | "extra_vercel_ids"
  | "extra_github_repos"
>;

function uniqueText(values: (string | null | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of values) {
    const t = v?.trim();
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out;
}

/**
 * Projecten versmelten: alles van alle projecten komt samen in het overgebleven project.
 * - Alle Vercel-projecten en GitHub-repo's blijven (de eerste is de hoofdkoppeling, de rest extra; hooguit 10 extra).
 * - Omschrijvingen onder elkaar, klanten samen ("A, B"), budgetten opgeteld.
 * - De laatste deadline en de hoogste voortgang tellen.
 */
export function mergeProjectFields(keeper: MergeFields, others: MergeFields[]): MergeFields {
  const all = [keeper, ...others];
  const vercel = uniqueText(all.flatMap((p) => [p.vercel_project_id, ...(p.extra_vercel_ids ?? [])]));
  const repos = uniqueText(all.flatMap((p) => [p.github_repo, ...(p.extra_github_repos ?? [])]));
  const descriptions = uniqueText(all.map((p) => p.description));
  const clients = uniqueText(all.map((p) => p.client));
  const budgets = all.map((p) => p.budget_cents).filter((b): b is number => b !== null);
  const deadlines = all.map((p) => p.deadline).filter((d): d is string => Boolean(d)).sort();
  return {
    github_repo: repos[0] ?? null,
    extra_github_repos: repos.slice(1, 11),
    vercel_project_id: vercel[0] ?? null,
    extra_vercel_ids: vercel.slice(1, 11),
    description: descriptions.length > 0 ? descriptions.join("\n\n").slice(0, 2000) : null,
    client: clients.length > 0 ? clients.join(", ").slice(0, 80) : null,
    budget_cents: budgets.length > 0 ? budgets.reduce((a, b) => a + b, 0) : null,
    deadline: deadlines.at(-1) ?? null,
    idea_id: all.find((p) => p.idea_id)?.idea_id ?? null,
    progress: Math.max(...all.map((p) => clampProgress(p.progress))),
  };
}

/** Links van de samengevoegde projecten die het overgebleven project nog niet heeft (zelfde URL = dubbel). */
export function linksToMove<T extends { id: string; url: string }>(keeperLinks: T[], otherLinks: T[]): { move: T[]; duplicate: T[] } {
  const seen = new Set(keeperLinks.map((l) => l.url.toLowerCase().replace(/\/+$/, "")));
  const move: T[] = [];
  const duplicate: T[] = [];
  for (const l of otherLinks) {
    const key = l.url.toLowerCase().replace(/\/+$/, "");
    if (seen.has(key)) duplicate.push(l);
    else {
      seen.add(key);
      move.push(l);
    }
  }
  return { move, duplicate };
}

/** Portfolio: alle afgeronde externe projecten, laatst afgerond eerst. */
export function portfolioProjects(projects: Project[]): Project[] {
  return projects
    .filter((p) => p.status === "done" && p.scope === "external")
    .sort((a, b) => (b.finished_on ?? b.created_at).localeCompare(a.finished_on ?? a.created_at));
}


function monthYear(iso: string | null | undefined): string | null {
  if (!iso || !/^\d{4}-\d{2}/.test(iso)) return null;
  return `${MONTHS_NL[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
}

/** "maart 2026 – juni 2026", of één maand als begin en einde gelijk zijn. */
export function portfolioPeriod(p: Pick<Project, "created_at" | "finished_on">): string | null {
  const start = monthYear(p.created_at);
  const end = monthYear(p.finished_on);
  if (!start) return end;
  if (!end || end === start) return start;
  return `${start} – ${end}`;
}

/** De websites van een project (links van het type website), als kale hostnaam + adres. */
export function portfolioSites(p: Pick<Project, "links">): { host: string; url: string }[] {
  const out: { host: string; url: string }[] = [];
  for (const l of p.links) {
    if (l.kind !== "website") continue;
    try {
      const u = new URL(l.url);
      if (u.protocol === "https:" && !out.some((o) => o.host === u.host)) out.push({ host: u.host, url: u.toString() });
    } catch {
      /* ongeldige link overslaan */
    }
  }
  return out;
}

/**
 * Voorstel voor een portfoliotekst, opgebouwd uit wat het dashboard weet.
 * Je kunt hem daarna zelf aanpassen; dan wordt jouw tekst bewaard.
 */
export function portfolioTemplate(
  p: Pick<Project, "name" | "client" | "description" | "created_at" | "finished_on" | "links" | "github_repo" | "extra_github_repos">,
): string {
  const parts: string[] = [];
  const period = portfolioPeriod(p);
  const forWho = p.client ? ` voor ${p.client}` : "";
  parts.push(`${p.name} is een project dat ik${forWho} heb gebouwd en opgeleverd${period ? ` (${period})` : ""}.`);
  const description = p.description?.trim();
  if (description) {
    for (const para of description.split(/\n\s*\n/)) {
      const t = para.replace(/\s+/g, " ").trim();
      if (t) parts.push(/[.!?]$/.test(t) ? t : `${t}.`);
    }
  }
  const sites = portfolioSites(p);
  if (sites.length === 1) parts.push(`Het project staat live op ${sites[0]!.host}.`);
  else if (sites.length > 1) parts.push(`Het project staat live op ${sites.map((s) => s.host).join(", ")}.`);
  const repos = [p.github_repo, ...p.extra_github_repos].filter(Boolean).length;
  if (repos > 0) parts.push("Van ontwerp tot oplevering zelf ontwikkeld, met de code beheerd in GitHub.");
  return parts.join(" ").slice(0, 4000);
}
