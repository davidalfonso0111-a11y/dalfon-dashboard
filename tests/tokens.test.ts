import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  expiryStatus,
  expiryText,
  needsAttention,
  soonCutoff,
  sortCredentials,
  type Credential,
} from "@/lib/credentials/logic";
import { credentialFields, looksLikeSecret } from "@/lib/credentials/schema";
import { monthStartUnix, parseTavilyUsage, sumOpenAiCosts, usagePercent } from "@/lib/usage/logic";
import { canOpen, routeNeed } from "@/lib/auth-rules";

const cred = (name: string, expires_on: string | null): Credential => ({
  id: name,
  name,
  purpose: null,
  location: null,
  expires_on,
  note: null,
});

describe("Tokens: vervaldata", () => {
  const today = "2026-11-08";

  it("bepaalt de status: verlopen, binnen 14 dagen, geldig of geen datum", () => {
    expect(expiryStatus("2026-11-07", today)).toBe("expired");
    expect(expiryStatus("2026-11-08", today)).toBe("soon");
    expect(expiryStatus("2026-11-22", today)).toBe("soon");
    expect(expiryStatus("2026-11-23", today)).toBe("ok");
    expect(expiryStatus(null, today)).toBe("none");
  });

  it("zegt in gewone woorden wanneer iets vervalt", () => {
    expect(expiryText("2026-11-08", today)).toBe("vervalt vandaag");
    expect(expiryText("2026-11-09", today)).toBe("vervalt morgen");
    expect(expiryText("2026-11-13", today)).toBe("vervalt over 5 dagen");
    expect(expiryText("2026-11-07", today)).toBe("gisteren verlopen");
    expect(expiryText("2026-11-01", today)).toBe("7 dagen geleden verlopen");
  });

  it("sorteert op vervaldatum, zonder datum onderaan", () => {
    const list = [cred("Z", null), cred("B", "2027-01-10"), cred("A", null), cred("C", "2026-12-01")];
    expect(sortCredentials(list).map((c) => c.name)).toEqual(["C", "B", "A", "Z"]);
  });

  it("telt wat aandacht vraagt en rekent de grens van 14 dagen uit (ook over een maand of jaar)", () => {
    const list = [cred("a", "2026-11-01"), cred("b", "2026-11-20"), cred("c", "2027-01-10"), cred("d", null)];
    expect(needsAttention(list, today)).toBe(2);
    expect(soonCutoff("2026-11-08")).toBe("2026-11-22");
    expect(soonCutoff("2026-12-25")).toBe("2027-01-08");
  });
});

describe("Tokens: nooit een geheime waarde opslaan", () => {
  it("herkent echte sleutels en weigert ze", () => {
    expect(looksLikeSecret("sk-proj-abcdefghijklmnop1234")).toBe(true);
    expect(looksLikeSecret("tvly-dev-XJ8eu1234567")).toBe(true);
    expect(looksLikeSecret("github_pat_11ABCDEFGHIJKLMNOPQRS")).toBe(true);
    expect(looksLikeSecret("ghp_abcdefghijklmnopqrstuvwxyz")).toBe(true);
    expect(looksLikeSecret("123456789:AAEabcdefghijklmnopqrstuvwxyz12345")).toBe(true);
    expect(looksLikeSecret("Vercel → omgevingsvariabelen")).toBe(false);
    expect(looksLikeSecret("OpenAI-sleutel voor de Telegram-bot")).toBe(false);
  });

  it("het formulier weigert een sleutel in eender welk tekstveld", () => {
    const base = { name: "GitHub", purpose: "", location: "", expires_on: "", note: "" };
    expect(credentialFields.safeParse(base).success).toBe(true);
    expect(credentialFields.safeParse({ ...base, note: "sleutel: ghp_abcdefghijklmnopqrstuvwxyz" }).success).toBe(false);
    expect(credentialFields.safeParse({ ...base, location: "sk-admin-abcdefghijklmnop" }).success).toBe(false);
    expect(credentialFields.safeParse({ ...base, expires_on: "2026-02-30" }).success).toBe(false);
    expect(credentialFields.parse({ ...base, expires_on: "2027-01-10" }).expires_on).toBe("2027-01-10");
  });
});

describe("Tokens: verbruik", () => {
  it("leest het Tavily-antwoord (accountniveau, val terug op de sleutel)", () => {
    expect(
      parseTavilyUsage({
        key: { usage: 150, limit: 1000 },
        account: { current_plan: "Researcher", plan_usage: 320, plan_limit: 1000, search_usage: 300, extract_usage: 20 },
      }),
    ).toEqual({ plan: "Researcher", used: 320, limit: 1000, search: 300, extract: 20 });
    expect(parseTavilyUsage({ key: { usage: 5, limit: null } })).toEqual({
      plan: null,
      used: 5,
      limit: null,
      search: 0,
      extract: 0,
    });
    expect(parseTavilyUsage({ foo: 1 })).toBeNull();
    expect(parseTavilyUsage("nonsense")).toBeNull();
  });

  it("rekent het percentage veilig uit", () => {
    expect(usagePercent(320, 1000)).toBe(32);
    expect(usagePercent(1200, 1000)).toBe(100);
    expect(usagePercent(5, null)).toBeNull();
    expect(usagePercent(5, 0)).toBeNull();
  });

  it("telt de OpenAI-kosten op over alle dagen en regels", () => {
    const page = {
      object: "page",
      has_more: true,
      next_page: "page_abc",
      data: [
        { results: [{ amount: { value: 0.12, currency: "usd" } }, { amount: { value: 0.03, currency: "usd" } }] },
        { results: [] },
        { results: [{ amount: { value: "0.5", currency: "usd" } }, { amount: { value: 9, currency: "eur" } }] },
      ],
    };
    const sum = sumOpenAiCosts(page);
    expect(sum?.usd).toBeCloseTo(0.65, 5);
    expect(sum?.hasMore).toBe(true);
    expect(sum?.nextPage).toBe("page_abc");
    expect(sumOpenAiCosts({ nope: true })).toBeNull();
  });

  it("begint de maand op de 1e om middernacht UTC", () => {
    expect(monthStartUnix(new Date("2026-11-08T03:40:00Z"))).toBe(Date.UTC(2026, 10, 1) / 1000);
  });
});

const SRC = join(__dirname, "../src");
function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}
const files = walk(SRC);
const rel = (f: string) => relative(SRC, f).replaceAll("\\", "/");
const read = (f: string) => readFileSync(f, "utf8");

describe("Tokens: beveiliging", () => {
  it("Tokens is alleen voor de superadmin", () => {
    expect(routeNeed("/tokens")).toBe("admin");
    expect(canOpen({ isAdmin: false, features: ["tasks", "ideas", "projects", "payments", "trading"] }, "/tokens")).toBe(false);
    for (const f of files.filter((f) => rel(f).startsWith("app/(app)/tokens/") || rel(f).startsWith("lib/credentials/data"))) {
      const src = read(f);
      const parts = src.split(/export (?:default )?async function /).slice(1);
      expect(parts.length, rel(f)).toBeGreaterThan(0);
      for (const part of parts) expect(part, rel(f)).toMatch(/await requireAdmin\(\)/);
    }
  });

  it("de app heeft geen veld en geen kolom voor de waarde van een sleutel", () => {
    const sql = read(join(__dirname, "../supabase/migrations/20261108010000_credentials.sql"));
    expect(sql).not.toMatch(/\b(value|secret|token_value|api_key)\s+text/i);
    const fields = read(join(SRC, "components/tokens/credential-fields.tsx"));
    expect(fields).not.toMatch(/type="password"|name="(value|secret|key)"/);
  });

  it("de verbruik-lezers doen alleen GET naar één vast adres, zonder redirects te volgen", () => {
    for (const [file, host, keyFn] of [
      ["lib/usage/tavily.ts", "https://api.tavily.com/usage", "tavilyApiKey()"],
      ["lib/usage/openai.ts", "https://api.openai.com/v1/organization/costs", "openAiAdminKey()"],
    ] as const) {
      const src = read(join(SRC, file));
      expect(src.match(/\bfetch\(/g)?.length, file).toBe(1);
      expect(src, file).toContain(host);
      expect(src, file).toMatch(/method: "GET"/);
      expect(src, file).toMatch(/redirect: "manual"/);
      expect(src, file).not.toMatch(/\bbody:/);
      expect(src, file).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/);
      expect(src, file).toContain(keyFn);
      expect(src, file).toMatch(/import "server-only"/);
      // Alleen dit ene adres, geen andere hosts.
      const urls = [...src.matchAll(/https:\/\/[^`"'?$]+/g)].map((m) => m[0]);
      for (const u of urls) expect(u, file).toBe(host);
    }
  });

  it("de Tavily- en OpenAI-sleutel worden alleen in env.ts en hun eigen lezer gebruikt", () => {
    for (const f of files) {
      const r = rel(f);
      if (r !== "lib/env.ts" && r !== "lib/usage/tavily.ts") expect(read(f), r).not.toMatch(/read\("TAVILY_API_KEY"\)|process\.env\.TAVILY|tavilyApiKey\(/);
      if (r !== "lib/env.ts" && r !== "lib/usage/openai.ts") expect(read(f), r).not.toMatch(/read\("OPENAI_ADMIN_KEY"\)|process\.env\.OPENAI|openAiAdminKey\(/);
    }
  });
});
