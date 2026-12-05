import { z } from "zod";

/**
 * Pure regels voor de n8n-pagina. De gegevens komen van je eigen dashboard-server
 * (…/api/workflows) en worden als onbetrouwbare invoer behandeld: streng gevalideerd
 * en ingekort voor ze op het scherm komen.
 */

const text = (max: number) => z.string().max(max);

const workflowSchema = z.object({
  id: text(100),
  name: text(200),
  instance: text(40),
  active: z.boolean(),
  lastRun: z
    .object({
      status: text(30),
      startedAt: text(40).nullable().optional(),
      mode: text(30).nullable().optional(),
    })
    .nullable()
    .optional(),
  ratio: z
    .object({
      success: z.number().int().nonnegative(),
      fail: z.number().int().nonnegative(),
      total: z.number().int().nonnegative(),
    })
    .optional(),
  url: text(500).optional(),
});

const instanceSchema = z.object({
  key: text(40),
  label: text(40),
  baseUrl: text(500).optional(),
  configured: z.boolean(),
  error: text(300).nullable().optional(),
  total: z.number().int().nonnegative().optional(),
  active: z.number().int().nonnegative().optional(),
});

const feedSchema = z.object({
  time: text(40),
  instance: text(40),
  name: text(200),
  status: text(30),
});

const payloadSchema = z.object({
  generatedAt: text(40).optional(),
  instances: z.array(z.unknown()).max(20),
  workflows: z.array(z.unknown()).max(2000),
  feed: z.array(z.unknown()).max(200).optional(),
  summary: z
    .object({
      errors24h: z.number().int().nonnegative().optional(),
      runningCount: z.number().int().nonnegative().optional(),
    })
    .optional(),
});

export type N8nInstance = {
  key: string;
  label: string;
  baseUrl: string | null;
  configured: boolean;
  error: string | null;
  total: number;
  active: number;
};

export type N8nWorkflow = {
  id: string;
  name: string;
  instance: string;
  active: boolean;
  lastStatus: string | null;
  lastStartedAt: string | null;
  success: number;
  fail: number;
  total: number;
  url: string | null;
};

export type N8nFeedItem = { time: string; instance: string; name: string; status: string };

export type N8nStatus = {
  generatedAt: string | null;
  instances: N8nInstance[];
  workflows: N8nWorkflow[];
  feed: N8nFeedItem[];
  errors24h: number;
};

/** Alleen gewone http(s)-links; alles anders (bv. javascript:) wordt weggelaten. */
export function safeLink(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    const u = new URL(value);
    return u.protocol === "https:" || u.protocol === "http:" ? u.href : null;
  } catch {
    return null;
  }
}

export function parseN8nStatus(json: unknown, only?: string[]): N8nStatus | null {
  const top = payloadSchema.safeParse(json);
  if (!top.success) return null;

  const wanted = (key: string) =>
    !only || only.some((k) => k.toLowerCase() === key.toLowerCase());

  const instances: N8nInstance[] = [];
  for (const raw of top.data.instances) {
    const p = instanceSchema.safeParse(raw);
    if (!p.success || !wanted(p.data.key)) continue;
    instances.push({
      key: p.data.key,
      label: p.data.label,
      baseUrl: safeLink(p.data.baseUrl),
      configured: p.data.configured,
      error: p.data.error ?? null,
      total: p.data.total ?? 0,
      active: p.data.active ?? 0,
    });
  }

  const workflows: N8nWorkflow[] = [];
  for (const raw of top.data.workflows) {
    const p = workflowSchema.safeParse(raw);
    if (!p.success || !wanted(p.data.instance)) continue;
    workflows.push({
      id: p.data.id,
      name: p.data.name,
      instance: p.data.instance,
      active: p.data.active,
      lastStatus: p.data.lastRun?.status ?? null,
      lastStartedAt: p.data.lastRun?.startedAt ?? null,
      success: p.data.ratio?.success ?? 0,
      fail: p.data.ratio?.fail ?? 0,
      total: p.data.ratio?.total ?? 0,
      url: safeLink(p.data.url),
    });
  }

  const feed: N8nFeedItem[] = [];
  for (const raw of top.data.feed ?? []) {
    const p = feedSchema.safeParse(raw);
    if (p.success && wanted(p.data.instance)) feed.push(p.data);
  }

  // Het totaal van je dashboard telt alle n8n's mee. Wordt er gefilterd,
  // tel dan zelf de fouten van de laatste 24 uur uit de getoonde uitvoeringen.
  const dayAgo = Date.now() - 24 * 60 * 60 * 1000;
  const errors24h = only
    ? feed.filter((f) => isFailure(f.status) && new Date(f.time).getTime() > dayAgo).length
    : (top.data.summary?.errors24h ?? 0);

  return {
    generatedAt: top.data.generatedAt ?? null,
    instances,
    workflows,
    feed,
    errors24h,
  };
}

/** Voegt de antwoorden van meerdere statusadressen samen tot één overzicht. */
export function mergeN8nStatus(parts: N8nStatus[]): N8nStatus {
  const seen = new Set<string>();
  const instances = parts.flatMap((p) => p.instances).filter((i) => {
    const k = i.key.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const feed = parts
    .flatMap((p) => p.feed)
    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
    .slice(0, 200);
  const times = parts.map((p) => p.generatedAt).filter((t): t is string => !!t).sort();
  return {
    generatedAt: times.length ? times[times.length - 1] : null,
    instances,
    workflows: parts.flatMap((p) => p.workflows),
    feed,
    errors24h: parts.reduce((n, p) => n + p.errors24h, 0),
  };
}

export type RunTone = "ok" | "bad" | "busy" | "muted";

export function runStatus(status: string | null): { label: string; tone: RunTone } {
  switch (status) {
    case "success":
      return { label: "Gelukt", tone: "ok" };
    case "error":
      return { label: "Mislukt", tone: "bad" };
    case "crashed":
      return { label: "Gecrasht", tone: "bad" };
    case "running":
      return { label: "Bezig", tone: "busy" };
    case "waiting":
      return { label: "Wacht", tone: "busy" };
    case "canceled":
      return { label: "Geannuleerd", tone: "muted" };
    case null:
      return { label: "Nog niet gelopen", tone: "muted" };
    default:
      return { label: status, tone: "muted" };
  }
}

export function isFailure(status: string | null): boolean {
  return status === "error" || status === "crashed";
}

/** "2 min geleden", "3 u geleden", "5 d geleden". */
export function ago(iso: string | null, now: Date = new Date()): string | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const sec = Math.max(0, Math.round((now.getTime() - t) / 1000));
  if (sec < 60) return "zojuist";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min geleden`;
  const hours = Math.round(min / 60);
  if (hours < 24) return `${hours} u geleden`;
  return `${Math.round(hours / 24)} d geleden`;
}

/** Actieve workflows (mislukte bovenaan, daarna meest recent) en de niet-actieve. */
export function splitWorkflows(workflows: N8nWorkflow[]): {
  active: N8nWorkflow[];
  inactive: N8nWorkflow[];
} {
  const byRecent = (a: N8nWorkflow, b: N8nWorkflow) =>
    (b.lastStartedAt ?? "").localeCompare(a.lastStartedAt ?? "") || a.name.localeCompare(b.name);
  const active = workflows.filter((w) => w.active).sort((a, b) => {
    const fa = isFailure(a.lastStatus) ? 0 : 1;
    const fb = isFailure(b.lastStatus) ? 0 : 1;
    return fa - fb || byRecent(a, b);
  });
  const inactive = workflows.filter((w) => !w.active).sort(byRecent);
  return { active, inactive };
}

/** Begrijpelijke tekst bij een fout die je dashboard meldt voor één n8n. */
export function describeInstanceError(error: string): string {
  if (/timeout|aborted/i.test(error)) return "Geen antwoord (time-out)";
  if (/HTTP 401|HTTP 403/.test(error)) return "Sleutel geweigerd";
  if (/HTTP 5\d\d/.test(error)) return "n8n geeft een serverfout";
  return error.slice(0, 120);
}

/** Begrijpelijke uitleg bij een HTTP-fout van het statusadres. */
export function describeHttpError(status: number, host: string): string {
  if (status === 404) {
    return `Het statusadres op ${host} bestaat niet (404). Zet in n8n de workflow "Dashboard – Workflowstatus (alleen lezen)" aan, of controleer N8N_STATUS_URL in Vercel.`;
  }
  if (status === 500) {
    return `De statusworkflow op ${host} geeft een fout (500). Controleer in n8n of de credential "n8n API (dashboard)" een geldige API-sleutel heeft.`;
  }
  return `Het statusadres op ${host} antwoordt met ${status}`;
}
