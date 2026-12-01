/** Pure verwerking van de verbruiksantwoorden van Tavily en OpenAI, los van het netwerk (testbaar). */

export type TavilyUsage = {
  plan: string | null;
  used: number;
  limit: number | null;
  search: number;
  extract: number;
};

function num(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function parseTavilyUsage(json: unknown): TavilyUsage | null {
  if (!json || typeof json !== "object") return null;
  const account = (json as { account?: Record<string, unknown> }).account;
  const key = (json as { key?: Record<string, unknown> }).key;
  const source = account ?? key;
  if (!source || typeof source !== "object") return null;

  const used = num(source.plan_usage) ?? num(source.usage);
  if (used === null) return null;
  const limit = num(source.plan_limit) ?? num(source.limit);
  const plan = typeof account?.current_plan === "string" ? account.current_plan.slice(0, 40) : null;
  return {
    plan,
    used,
    limit,
    search: num(source.search_usage) ?? 0,
    extract: num(source.extract_usage) ?? 0,
  };
}

/** Percentage gebruikt (0–100), of null als er geen limiet is. */
export function usagePercent(used: number, limit: number | null): number | null {
  if (!limit || limit <= 0) return null;
  return Math.min(100, Math.max(0, Math.round((used / limit) * 100)));
}

/** Telt alle bedragen (USD) op uit één pagina van /v1/organization/costs. */
export function sumOpenAiCosts(json: unknown): { usd: number; hasMore: boolean; nextPage: string | null } | null {
  if (!json || typeof json !== "object") return null;
  const data = (json as { data?: unknown }).data;
  if (!Array.isArray(data)) return null;
  let usd = 0;
  for (const bucket of data) {
    const results = (bucket as { results?: unknown })?.results;
    if (!Array.isArray(results)) continue;
    for (const r of results) {
      const amount = (r as { amount?: { value?: unknown; currency?: unknown } })?.amount;
      const value = typeof amount?.value === "number" ? amount.value : Number(amount?.value);
      const currency = typeof amount?.currency === "string" ? amount.currency.toLowerCase() : "usd";
      if (Number.isFinite(value) && currency === "usd") usd += value;
    }
  }
  const page = (json as { next_page?: unknown }).next_page;
  return {
    usd,
    hasMore: (json as { has_more?: unknown }).has_more === true,
    nextPage: typeof page === "string" && page.length <= 200 ? page : null,
  };
}

/** Begin van de huidige maand in UTC, als Unix-seconden (zo rekent OpenAI). */
export function monthStartUnix(now: Date = new Date()): number {
  return Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1) / 1000);
}

export function formatUsdAmount(usd: number): string {
  return new Intl.NumberFormat("nl-BE", { style: "currency", currency: "USD" }).format(usd);
}
