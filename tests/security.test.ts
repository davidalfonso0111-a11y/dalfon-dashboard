import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/**
 * Statische veiligheidscontroles op de broncode. Deze tests falen als iemand
 * (ik, jij of een AI) later per ongeluk een gevaarlijk patroon toevoegt.
 */

const SRC = join(__dirname, "..", "src");

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const files = walk(SRC).filter((f) => /\.(ts|tsx)$/.test(f));
const read = (f: string) => readFileSync(f, "utf8");
const rel = (f: string) => relative(SRC, f).replaceAll("\\", "/");

describe("geheimen en sleutels", () => {
  it("de Supabase-sleutel met volledige rechten staat alleen in env.ts en wordt alleen door de bot-lezer gebruikt", () => {
    for (const f of files) {
      if (rel(f) === "lib/env.ts") continue;
      expect(read(f), rel(f)).not.toMatch(/SERVICE_ROLE|service_role|SUPABASE_SECRET|sb_secret_/);
      if (!["lib/bot/db.ts", "lib/admin/users.ts"].includes(rel(f))) expect(read(f), rel(f)).not.toMatch(/serviceRoleKey/);
    }
  });

  it("de bot-sleutel wordt alleen in env.ts en de sleutelcontrole gebruikt", () => {
    for (const f of files) {
      if (["lib/env.ts", "lib/bot/auth.ts"].includes(rel(f))) continue;
      expect(read(f), rel(f)).not.toMatch(/BOT_API_KEY|botApiKey/);
    }
  });

  it("de app verstuurt zelf geen mails: goedkeuren en versturen gebeurt alleen in Telegram", () => {
    for (const f of files) {
      expect(read(f), rel(f)).not.toMatch(/MAIL_WEBHOOK|nodemailer|sendInboxEmail|acceptInboxItem/);
    }
    expect(read(join(SRC, "app/(app)/voorstellen/actions.ts"))).not.toMatch(/"(sent|accepted|sending)" *[,}]\s*(processed_at|sent_at)/);
  });

  it("de geheime sleutel voor meldingen en web-push worden alleen in de verzender gebruikt", () => {
    for (const f of files) {
      if (rel(f) !== "lib/env.ts") expect(read(f), rel(f)).not.toMatch(/VAPID_PRIVATE_KEY/);
      if (rel(f) !== "lib/push/send.ts") expect(read(f), rel(f)).not.toMatch(/from "web-push"/);
      if (["lib/env.ts", "lib/push/send.ts", "app/(app)/instellingen/page.tsx"].includes(rel(f))) continue;
      expect(read(f), rel(f)).not.toMatch(/pushKeys/);
    }
    // De pagina geeft alleen de publieke sleutel door aan de browser.
    expect(read(join(SRC, "app/(app)/instellingen/page.tsx"))).toMatch(/publicKey=\{push\.publicKey\}/);
  });

  it("alleen de twee publieke Supabase-variabelen mogen naar de browser", () => {
    const allowed = new Set([
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    ]);
    for (const f of [...files, join(SRC, "..", "next.config.ts")]) {
      for (const m of read(f).matchAll(/NEXT_PUBLIC_[A-Z0-9_]+/g)) {
        expect(allowed.has(m[0]), `${rel(f)}: ${m[0]}`).toBe(true);
      }
    }
  });

  it("server-modules met env/auth zijn gemarkeerd als server-only", () => {
    for (const name of [
      "lib/env.ts",
      "lib/auth.ts",
      "lib/supabase/server.ts",
      "lib/tasks/data.ts",
      "lib/projects/data.ts",
      "lib/payments/data.ts",
      "lib/trading/data.ts",
      "lib/ideas/data.ts",
      "lib/certificates/data.ts",
      "lib/today-layout/data.ts",
      "lib/forex/client.ts",
      "lib/appearance-server.ts",
      "lib/status/check.ts",
      "lib/status/record.ts",
      "lib/github/client.ts",
      "lib/n8n/client.ts",
      "lib/bot/auth.ts",
      "lib/bot/db.ts",
      "lib/bot/data.ts",
      "lib/ai-inbox/data.ts",
      "lib/mails/data.ts",
      "lib/push/send.ts",
      "lib/admin/users.ts",
      "lib/usage/tavily.ts",
      "lib/usage/openai.ts",
      "lib/credentials/data.ts",
      "lib/ledger/data.ts",
    ]) {
      expect(read(join(SRC, name)), name).toMatch(/import "server-only"/);
    }
  });
});

describe("toegang", () => {
  it("elke pagina achter de login roept requireUser() aan", () => {
    const pages = files.filter((f) => rel(f).startsWith("app/(app)/") && f.endsWith("page.tsx"));
    expect(pages.length).toBeGreaterThan(0);
    for (const p of pages) {
      expect(read(p), rel(p)).toMatch(/await require(User|Feature|Admin)\(/);
    }
  });

  it("elke route achter de login controleert de gebruiker en blijft alleen-lezen", () => {
    const routes = files.filter((f) => rel(f).startsWith("app/(app)/") && /\/route\.ts$/.test(f));
    expect(routes.length).toBeGreaterThan(0);
    for (const f of routes) {
      const src = read(f);
      expect(src, rel(f)).toMatch(/await require(User|Feature|Admin)\(/);
      expect(src, rel(f)).not.toMatch(/export async function (POST|PUT|PATCH|DELETE)\b/);
    }
  });

  it("elke server-actie achter de login controleert de gebruiker", () => {
    const actionFiles = files.filter(
      (f) => rel(f).startsWith("app/(app)/") && read(f).startsWith('"use server"'),
    );
    expect(actionFiles.length).toBeGreaterThan(0);
    for (const f of actionFiles) {
      const parts = read(f).split(/export async function /).slice(1);
      for (const part of parts) {
        const name = part.slice(0, part.indexOf("("));
        if (name === "signOut") continue; // uitloggen mag altijd
        expect(part, `${rel(f)} → ${name}`).toMatch(/await require(User|Feature|Admin)\(/);
      }
    }
  });

  it("elke update/delete in de app filtert ook op user_id", () => {
    let checked = 0;
    for (const f of files) {
      const src = read(f);
      for (const m of src.matchAll(/\.(update|delete)\(/g)) {
        // Het gebruikersbeheer werkt bewust op een ander account; daar geldt een eigen test hieronder.
        if (rel(f) === "lib/admin/users.ts") continue;
        const statement = src.slice(m.index, src.indexOf(";", m.index));
        expect(statement, `${rel(f)} @${m.index}`).toContain('.eq("user_id", user.id)');
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(0);
  });
});

describe("uitgaande netwerkcalls", () => {
  const CHECK_FILE = "lib/status/check.ts";
  const GITHUB_FILE = "lib/github/client.ts";
  const N8N_FILE = "lib/n8n/client.ts";
  const FOREX_FILE = "lib/forex/client.ts";
  const EXPORT_FILE = "components/trading/export-panel.tsx";
  const BTC_FILE = "lib/finance/btc-price.ts";
  const VERCEL_FILE = "lib/vercel/client.ts";
  const AICLIPPER_FILE = "lib/aiclipper/client.ts";
  const WISE_FILE = "lib/wise/client.ts";
  const WALLET_FILE = "lib/btcwallet/client.ts";
  const USAGE_FILES = ["lib/usage/tavily.ts", "lib/usage/openai.ts"];
  const LEAD_WEBHOOK_FILE = "lib/digital/lead-webhook.ts";
  const LEAD_SEND_FILE = "lib/digital/send-lead.ts";
  const BANKING_FILE = "lib/enablebanking/client.ts";

  it("alleen de online-check, de GitHub-, n8n-, kalender-lezer en andere vaste koppelingen mogen naar buiten bellen", () => {
    for (const f of files) {
      if ([CHECK_FILE, GITHUB_FILE, N8N_FILE, FOREX_FILE, EXPORT_FILE, BTC_FILE, VERCEL_FILE, AICLIPPER_FILE, WISE_FILE, WALLET_FILE, LEAD_WEBHOOK_FILE, LEAD_SEND_FILE, BANKING_FILE, ...USAGE_FILES].includes(rel(f))) continue;
      expect(read(f), rel(f)).not.toMatch(/\bfetch\(|XMLHttpRequest|axios|undici/);
    }
  });

  it("de ING-lezer (Enable Banking) kan alleen toestemming vragen en lezen, nooit betalen", () => {
    const src = read(join(SRC, BANKING_FILE));
    expect(src).toMatch(/^import "server-only";/);
    expect(src.match(/\bfetch\(/g)).toHaveLength(1);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src).toMatch(/const BASE = "https:\/\/api\.enablebanking\.com";/);
    const paths = [...src.matchAll(/call\(\s*["`]([^`"]+)["`]/g)].map((m) => m[1]);
    expect(paths.length).toBeGreaterThan(3);
    for (const p of paths) expect(p).toMatch(/^\/(aspsps\?|auth$|sessions$|accounts\/\$\{encodeURIComponent\(account\.uid\)\}\/transactions\?)/);
    expect(src).not.toMatch(/\/payments|payment_/i);
    expect(src).toMatch(/viewer\?\.isAdmin/);
  });

  it("zonder login-sessie (asOwner) lezen kan alleen via het kwartaaladres, dat eerst de bot-sleutel controleert", () => {
    for (const f of files) {
      if (rel(f) !== "lib/boekhouding/bot-books.ts") expect(read(f), rel(f)).not.toMatch(/asOwner: true/);
      if (!["lib/boekhouding/bot-books.ts", "app/api/bot/kwartaal/route.ts"].includes(rel(f))) expect(read(f), rel(f)).not.toMatch(/botQuarterFile/);
      if (!["lib/boekhouding/bot-books.ts", "lib/bot/db.ts"].includes(rel(f))) expect(read(f), rel(f)).not.toMatch(/botReceiptFile/);
    }
    const route = read(join(SRC, "app/api/bot/kwartaal/route.ts"));
    expect(route).toMatch(/if \(!\(await botKeyMatches\(request\.headers\.get\("x-bot-key"\)\)\)\) return notFound\(\);/);
    expect(route.indexOf("botKeyMatches(")).toBeLessThan(route.indexOf("await botQuarterFile("));
  });

  it("de lead-doorsturing post alleen naar N8N_WEBHOOK_URL, op de server, zonder redirects", () => {
    const src = read(join(SRC, LEAD_WEBHOOK_FILE));
    expect(src).toMatch(/^import "server-only";/);
    expect(src).toMatch(/fetch\(url,/);
    expect(src).toMatch(/const url = leadWebhookUrl\(\);/);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src.match(/\bfetch\(/g)).toHaveLength(1);
  });

  it("de homepage stuurt leads alleen naar de eigen /api/lead", () => {
    const src = read(join(SRC, LEAD_SEND_FILE));
    expect(src.match(/\bfetch\(/g)).toHaveLength(1);
    expect(src).toMatch(/fetch\("\/api\/lead",/);
  });

  it("de AI Clipper-lezer doet alleen GET naar het adres uit de omgeving, alleen voor de beheerder", () => {
    const src = read(join(SRC, AICLIPPER_FILE));
    expect(src).toMatch(/^import "server-only";/);
    expect(src).toMatch(/method: "GET"/);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src).toMatch(/viewer\?\.isAdmin/);
    expect(src).toMatch(/aiclipperFeedUrl\(\)/);
    expect(src).not.toMatch(/\bbody:/);
    expect(src).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/);
  });

  it("de AI Clipper-sleutel wordt alleen in env.ts en de lezer gebruikt", () => {
    for (const f of files) {
      if (["lib/env.ts", AICLIPPER_FILE].includes(rel(f))) continue;
      expect(read(f), rel(f)).not.toMatch(/aiclipperFeedKey|AICLIPPER_FEED_KEY/);
    }
  });

  it("de online-check doet alleen GET, zonder body en zonder redirects te volgen", () => {
    const src = read(join(SRC, CHECK_FILE));
    expect(src).toMatch(/method: "GET"/);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src).not.toMatch(/\bbody:/);
    expect(src).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/);
    // Elke URL gaat eerst door de validatie.
    expect(src).toMatch(/validateCheckUrl\(/);
    // Geen sleutels of cookies meesturen.
    expect(src).not.toMatch(/authorization|cookie|api[-_]?key|bearer/i);
  });

  it("de GitHub-lezer doet alleen GET naar api.github.com, zonder body of redirects", () => {
    const src = read(join(SRC, GITHUB_FILE));
    expect(src).toMatch(/method: "GET"/);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src).not.toMatch(/\bbody:/);
    expect(src).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/i);
    // Eén vaste host, repo-naam eerst gevalideerd.
    expect(src).toMatch(/https:\/\/api\.github\.com\/repos\//);
    expect(src).toMatch(/parseRepo\(/);
    // Alleen het commit-endpoint, geen andere paden.
    const urls = [...src.matchAll(/https:\/\/api\.github\.com[^`"']*/g)].map((m) => m[0]);
    expect(urls.length).toBeGreaterThan(0);
    for (const u of urls) expect(u).toMatch(/\/commits\?per_page=1$/);
    // Token alleen uit de server-omgeving, nooit uit invoer.
    expect(src).toMatch(/githubToken\(\)/);
    // Geen schrijf-endpoints.
    expect(src).not.toMatch(/\/(git\/|issues|pulls|hooks|dispatches|statuses|contents|releases)/);
  });

  it("de Vercel-lezer doet alleen GET naar api.vercel.com (projecten en deploys), token alleen uit de omgeving", () => {
    const src = read(join(SRC, VERCEL_FILE));
    expect(src.match(/\bfetch\(/g)?.length).toBe(1);
    expect(src).toMatch(/method: "GET"/);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src).not.toMatch(/\bbody:/);
    expect(src).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/i);
    // Eén vaste host.
    expect(src).toMatch(/`https:\/\/api\.vercel\.com\$\{path\}/);
    // Alleen deze leespaden, project-ID eerst gevalideerd.
    const paths = [...src.matchAll(/vercelGet\(["`]([^`"]+)["`]\)/g)].map((m) => m[1]);
    expect(paths).toHaveLength(3);
    expect(paths.length).toBeGreaterThan(0);
    for (const p of paths) expect(p).toMatch(/^\/v9\/projects(\?limit=100|\/\$\{id\})$|^\/v6\/deployments\?projectId=\$\{id\}&limit=20$/);
    expect(src).toMatch(/isVercelProjectId\(projectId\)/);
    expect(src).toMatch(/vercelToken\(\)/);
    // Alleen de beheerder.
    expect(src).toMatch(/isAdmin/);
    // Nooit naar de browser: server-only.
    expect(src).toMatch(/^import "server-only";/);
  });

  it("de Wise-lezer doet alleen GET naar api.wise.com (profiel, saldi, activiteiten, koersen), token alleen uit de omgeving", () => {
    const src = read(join(SRC, WISE_FILE));
    expect(src.match(/\bfetch\(/g)?.length).toBe(1);
    expect(src).toMatch(/method: "GET"/);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src).not.toMatch(/\bbody:/);
    expect(src).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/i);
    // Eén vaste host.
    expect(src).toMatch(/`https:\/\/api\.wise\.com\$\{path\}/);
    // Alleen deze leespaden: nooit transfers, quotes, statements of andere schrijf-endpoints.
    const paths = [...src.matchAll(/wiseGet\(token, ["`]([^`"]+)["`]/g)].map((m) => m[1]);
    expect(paths).toHaveLength(4);
    for (const p of paths) {
      expect(p).toMatch(
        /^\/v2\/profiles$|^\/v1\/profiles\/\$\{encodeURIComponent\(profileId\)\}\/activities\?since=\$\{since\}&size=100\$\{next\}$|^\/v4\/profiles\/\$\{encodeURIComponent\(profileId\)\}\/balances\?types=STANDARD,SAVINGS$|^\/v1\/rates\?source=\$\{c\}&target=EUR$/,
      );
    }
    expect(src).not.toMatch(/transfers|quotes|statement|recipients|accounts/i);
    expect(src).toMatch(/wiseToken\(\)/);
    // Alleen de beheerder.
    expect(src).toMatch(/viewer\?\.isAdmin/);
    // Nooit naar de browser: server-only.
    expect(src).toMatch(/^import "server-only";/);
  });

  it("de Wise-token komt alleen in env.ts en de Wise-lezer voor; alleen de Wise-lezer kent api.wise.com", () => {
    for (const f of files) {
      if (["lib/env.ts", WISE_FILE].includes(rel(f))) continue;
      expect(read(f), rel(f)).not.toMatch(/wiseToken|process\.env[^;\n]*WISE|read\("WISE_API_TOKEN"\)/);
      if (rel(f) !== WISE_FILE) expect(read(f), rel(f)).not.toMatch(/api\.(wise|transferwise)\.com/i);
    }
  });

  it("de wallet-lezer doet alleen GET naar mempool.space (adres, transacties, koers), zonder sleutels", () => {
    const src = read(join(SRC, WALLET_FILE));
    expect(src.match(/\bfetch\(/g)?.length).toBe(1);
    expect(src).toMatch(/method: "GET"/);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src).not.toMatch(/\bbody:/);
    expect(src).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/i);
    expect(src).not.toMatch(/authorization/i);
    expect(src).toMatch(/`https:\/\/mempool\.space\$\{path\}/);
    const paths = [...src.matchAll(/mempoolGet\(`([^`]+)`/g)].map((m) => m[1]);
    expect(paths).toHaveLength(3);
    for (const p of paths) {
      expect(p).toMatch(/^\/api\/address\/\$\{address\}(\/txs)?$|^\/api\/v1\/historical-price\?currency=EUR&timestamp=\$\{ts\}$/);
    }
    // Adressen worden eerst gevalideerd.
    expect(src.match(/isBtcAddress\(address\)/g)?.length).toBe(2);
    expect(src).toMatch(/viewer\?\.isAdmin/);
    expect(src).toMatch(/^import "server-only";/);
  });

  it("de wallet wordt nooit met een private key ingelezen", () => {
    const rules = read(join(SRC, "lib/btcwallet/rules.ts"));
    expect(rules).toMatch(/k\.privateKey \? null : k/);
    expect(rules).not.toMatch(/xprv|zprv|yprv|mnemonic|seed/i);
  });

  it("de n8n-lezer doet alleen GET naar het adres uit de omgeving, zonder sleutels", () => {
    const src = read(join(SRC, N8N_FILE));
    expect(src).toMatch(/method: "GET"/);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src).not.toMatch(/\bbody:/);
    expect(src).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/i);
    // Adres uit N8N_STATUS_URL, eerst gevalideerd (https, domeinnaam).
    expect(src).toMatch(/n8nStatusUrls\(\)/);
    expect(src).toMatch(/validateCheckUrl\(/);
    // Geen sleutels, cookies of n8n-API-paden: het dashboard kent geen n8n-sleutel.
    expect(src).not.toMatch(/authorization|cookie|api[-_]?key|bearer|\/api\/v1/i);
  });

  it("de kalender-lezer doet alleen GET naar één vast adres, zonder sleutels, body of redirects", () => {
    const src = read(join(SRC, FOREX_FILE));
    expect(src).toMatch(/method: "GET"/);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src).not.toMatch(/\bbody:/);
    expect(src).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/i);
    // Vast adres uit de regels, niet uit invoer.
    expect(src).toMatch(/fetch\(FEED_URL/);
    expect(read(join(SRC, "lib/forex/rules.ts"))).toMatch(
      /FEED_URL = "https:\/\/nfs\.faireconomy\.media\/ff_calendar_thisweek\.json"/,
    );
    // Geen sleutels of cookies meesturen.
    expect(src).not.toMatch(/authorization|cookie|api[-_]?key|bearer/i);
  });

  it("de BTC-koerslezer doet alleen GET naar één vast CoinGecko-adres, zonder sleutels, body of redirects", () => {
    const src = read(join(SRC, BTC_FILE));
    expect(src.match(/\bfetch\(/g)?.length).toBe(1);
    expect(src).toMatch(/fetch\(BTC_PRICE_URL/);
    expect(src).toMatch(/method: "GET"/);
    expect(src).toMatch(/redirect: "manual"/);
    expect(src).not.toMatch(/\bbody:/);
    expect(src).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/i);
    expect(read(join(SRC, "lib/finance/rules.ts"))).toMatch(
      /BTC_PRICE_URL = "https:\/\/api\.coingecko\.com\/api\/v3\/simple\/price\?ids=bitcoin&vs_currencies=eur,usd"/,
    );
    expect(src).not.toMatch(/authorization|cookie|api[-_]?key|bearer/i);
  });

  it("de exportknop leest alleen je eigen app (/trading/…), met GET en zonder externe adressen", () => {
    const src = read(join(SRC, EXPORT_FILE));
    expect(src.match(/\bfetch\(/g)?.length).toBe(1);
    expect(src).toMatch(/startsWith\("\/trading\/"\)/);
    expect(src).toMatch(/method: "GET"/);
    expect(src).not.toMatch(/https?:\/\//);
    expect(src).not.toMatch(/\bbody:/);
    expect(src).not.toMatch(/"(POST|PUT|PATCH|DELETE)"/i);
  });

  it("alleen de GitHub-lezer kent api.github.com, alleen de Vercel-lezer api.vercel.com; geen Railway- of n8n-API's", () => {
    for (const f of files) {
      if (rel(f) !== GITHUB_FILE) {
        expect(read(f), rel(f)).not.toMatch(/api\.github\.com/i);
      }
      if (rel(f) !== VERCEL_FILE) {
        expect(read(f), rel(f)).not.toMatch(/api\.vercel\.com/i);
      }
      expect(read(f), rel(f)).not.toMatch(/railway\.(app|com)\/graphql|\/api\/v1\/(workflows|executions)|X-N8N-API-KEY/i);
    }
  });

  it("de Vercel-token komt alleen in env.ts en de Vercel-lezer voor", () => {
    for (const f of files) {
      if (["lib/env.ts", VERCEL_FILE].includes(rel(f))) continue;
      // De naam mag in uitleg staan; de waarde lezen mag alleen env.ts.
      expect(read(f), rel(f)).not.toMatch(/vercelToken|process\.env[^;\n]*VERCEL|read\("VERCEL_API_TOKEN"\)/);
    }
  });

  it("het GitHub-token komt alleen in env.ts en de GitHub-lezer voor", () => {
    for (const f of files) {
      if (["lib/env.ts", GITHUB_FILE].includes(rel(f))) continue;
      expect(read(f), rel(f)).not.toMatch(/GITHUB_TOKEN|githubToken/);
    }
  });
});

describe("bot-adressen (lezen, en alleen toevoegen aan het AI-postvak)", () => {
  const botFiles = files.filter((f) => rel(f).startsWith("lib/bot/") || rel(f).startsWith("app/api/bot/"));

  it("bevat bestanden om te controleren", () => {
    expect(botFiles.length).toBeGreaterThanOrEqual(5);
  });

  it("kan niets wijzigen, verwijderen, uploaden of naar buiten bellen", () => {
    for (const f of botFiles) {
      // Eén uitzondering: de database-module mag een bonfoto uit de eigen map DOWNLOADEN.
      const src = rel(f) === "lib/bot/db.ts" ? read(f).replace('.storage.from("receipts").download(path)', "") : read(f);
      expect(src, rel(f)).not.toMatch(
        /\.(update|delete|upsert|rpc)\(|\.storage\b|\bfetch\(|\.auth\.admin|functions\.invoke/,
      );
    }
  });

  it("de enige schrijfactie is één insert in ai_inbox, in de database-module", () => {
    const inserts = botFiles.flatMap((f) =>
      [...read(f).matchAll(/\.insert\(/g)].map((m) => ({ file: rel(f), at: m.index ?? 0 })),
    );
    expect(inserts).toHaveLength(1);
    expect(inserts[0].file).toBe("lib/bot/db.ts");
    const src = read(join(SRC, "lib/bot/db.ts"));
    const statement = src.slice(src.lastIndexOf("await client", inserts[0].at), inserts[0].at + 40);
    expect(statement).toContain('.from("ai_inbox")');
    // Het gebruikers-ID komt uit de omgeving, nooit uit de aanvraag.
    expect(src).toMatch(/user_id: userId/);
  });

  it("het adres kent alleen GET en POST, POST alleen voor het postvak, en controleert eerst de sleutel", () => {
    const src = read(join(SRC, "app/api/bot/[topic]/route.ts"));
    expect(src).toMatch(/export async function GET\b/);
    expect(src).toMatch(/export async function POST\b/);
    expect(src).not.toMatch(/export async function (PUT|PATCH|DELETE)\b/);
    const post = src.slice(src.indexOf("export async function POST"));
    expect(post).toMatch(/topic !== "postvak"/);
    for (const part of [src.slice(0, src.indexOf("export async function POST")), post]) {
      expect(part.indexOf("botKeyMatches(")).toBeGreaterThan(-1);
    }
    expect(post.indexOf("botKeyMatches(")).toBeLessThan(post.indexOf("addToInbox("));
    expect(src.indexOf("botKeyMatches(")).toBeLessThan(src.indexOf("answer("));
  });

  it("de database-lezer geeft de client nooit door en filtert altijd op je eigen gebruiker", () => {
    const src = read(join(SRC, "lib/bot/db.ts"));
    expect(src).not.toMatch(/export (const|let|function) (client|supabase|admin)/i);
    expect(src.match(/createClient\(/g)?.length).toBe(1);
    expect(src).toMatch(/\.eq\("user_id", userId\)/);
    expect(src).toMatch(/BOT_TABLES/);
  });
});
