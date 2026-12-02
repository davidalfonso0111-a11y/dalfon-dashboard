/**
 * Pure regels voor de koppeling met je AI Clipper (alleen lezen), los van netwerk en framework.
 * Alles wat uit de clipper komt, wordt hier streng nagekeken voor we het tonen.
 */

export const AI_STAGES = ["queued", "downloading", "transcribing", "scoring", "rendering", "done", "failed"] as const;
export type AiStage = (typeof AI_STAGES)[number];

export const AI_STATUSES = ["awaiting_approval", "approved", "posted", "rejected", "failed", "deleted"] as const;
export type AiStatus = (typeof AI_STATUSES)[number];

export const AI_STATUS_LABEL: Record<AiStatus, string> = {
  awaiting_approval: "Wacht op goedkeuring",
  approved: "Goedgekeurd",
  posted: "Gepost",
  rejected: "Afgewezen",
  failed: "Mislukt",
  deleted: "Verwijderd",
};

export const AI_STAGE_LABEL: Record<AiStage, string> = {
  queued: "In de wachtrij",
  downloading: "Downloaden",
  transcribing: "Uitschrijven",
  scoring: "Beoordelen",
  rendering: "Renderen",
  done: "Klaar",
  failed: "Mislukt",
};

export type AiClip = {
  id: string;
  title: string;
  stage: AiStage | null;
  status: AiStatus | null;
  progress: number;
  viralScore: number | null;
  platform: string | null;
  campaign: string | null;
  views: number;
  likes: number;
  comments: number;
  /** Inkomsten in dollarcent. */
  earningsUsdCents: number;
  /** Klikbare https-links (of null). */
  clipUrl: string | null;
  postUrl: string | null;
  sourceUrl: string | null;
  /** YYYY-MM-DD: postdatum, anders aanmaakdatum. */
  date: string | null;
  createdAt: string | null;
};

function text(value: unknown, max = 200): string | null {
  if (typeof value !== "string") return null;
  const v = value.trim();
  if (!v) return null;
  return v.length > max ? `${v.slice(0, max - 1)}…` : v;
}

function count(value: unknown): number {
  const n = typeof value === "string" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.min(Math.round(n), 1e12) : 0;
}

/** Alleen echte https-adressen, zonder inloggegevens. */
export function safeHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 1000) return null;
  try {
    const u = new URL(value.trim());
    if (u.protocol !== "https:" || u.username || u.password) return null;
    return u.toString();
  } catch {
    return null;
  }
}

function isoDate(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const v = value.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) {
    const d = new Date(v.length === 10 ? `${v}T00:00:00Z` : v);
    return Number.isNaN(d.getTime()) ? null : v.slice(0, 10);
  }
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

function isoTime(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function oneOf<T extends string>(list: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (list as readonly string[]).includes(value) ? (value as T) : null;
}

/** Eén rij uit de clipper. Onverwachte vorm → null. */
export function toAiClip(raw: unknown): AiClip | null {
  const r = raw as Record<string, unknown> | null;
  if (!r || typeof r !== "object") return null;
  const id = text(r.clip_id, 100) ?? (typeof r.id === "number" || typeof r.id === "string" ? String(r.id).slice(0, 100) : null);
  if (!id) return null;
  const score = typeof r.viral_score === "number" && Number.isFinite(r.viral_score) ? Math.max(0, Math.min(100, Math.round(r.viral_score))) : null;
  const earnings = typeof r.earnings === "number" && Number.isFinite(r.earnings) && r.earnings > 0 ? Math.round(r.earnings * 100) : 0;
  const createdAt = isoTime(r.createdAt);
  return {
    id,
    title: text(r.title, 160) ?? "Clip zonder titel",
    stage: oneOf(AI_STAGES, r.stage),
    status: oneOf(AI_STATUSES, r.status),
    progress: Math.min(100, count(r.progress)),
    viralScore: score,
    platform: text(r.platform, 30)?.toLowerCase() ?? null,
    campaign: text(r.campaign, 60),
    views: count(r.views),
    likes: count(r.likes),
    comments: count(r.comments),
    earningsUsdCents: Math.min(earnings, 1e12),
    clipUrl: safeHttpsUrl(r.stored_url) ?? safeHttpsUrl(r.clip_url),
    postUrl: safeHttpsUrl(r.post_url),
    sourceUrl: safeHttpsUrl(r.source_url),
    date: isoDate(r.posted_at) ?? (createdAt ? createdAt.slice(0, 10) : null),
    createdAt,
  };
}

/** Antwoord van de clipper ({ clips: [...] }) → clips, nieuwste eerst, zonder verwijderde. Hooguit 500. */
export function parseClipperFeed(json: unknown): AiClip[] | null {
  const list = (json as { clips?: unknown } | null)?.clips;
  if (!Array.isArray(list)) return null;
  const seen = new Set<string>();
  const out: AiClip[] = [];
  for (const raw of list) {
    const clip = toAiClip(raw);
    if (!clip || clip.status === "deleted" || seen.has(clip.id)) continue;
    seen.add(clip.id);
    out.push(clip);
  }
  return out
    .sort((a, b) => (b.createdAt ?? b.date ?? "").localeCompare(a.createdAt ?? a.date ?? ""))
    .slice(0, 500);
}

export type AiClipStats = { clips: number; posted: number; inProgress: number; views: number; earningsUsdCents: number };

export function aiClipStats(clips: AiClip[]): AiClipStats {
  const s: AiClipStats = { clips: clips.length, posted: 0, inProgress: 0, views: 0, earningsUsdCents: 0 };
  for (const c of clips) {
    if (c.status === "posted") s.posted++;
    if (c.stage && c.stage !== "done" && c.stage !== "failed") s.inProgress++;
    s.views += c.views;
    s.earningsUsdCents += c.earningsUsdCents;
  }
  return s;
}
