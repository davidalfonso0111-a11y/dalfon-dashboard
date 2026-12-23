import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { claimSchema, isGone, isPushEndpoint, subscriptionSchema } from "@/lib/push/logic";
import { isPublicPath } from "@/lib/auth-rules";

const ROOT = join(__dirname, "..");
const device = { endpoint: "https://web.push.apple.com/abc", p256dh: "B".repeat(87), auth: "a".repeat(22) };

describe("meldingen", () => {
  it("stuurt alleen naar bekende pushdiensten", () => {
    for (const ok of [
      "https://web.push.apple.com/QH",
      "https://fcm.googleapis.com/fcm/send/x",
      "https://updates.push.services.mozilla.com/wpush/v2/x",
      "https://wns2-am3p.notify.windows.com/w/?token=x",
    ]) expect(isPushEndpoint(ok), ok).toBe(true);
    for (const bad of [
      "http://web.push.apple.com/x",
      "https://web.push.apple.com.evil.com/x",
      "https://evil.com/web.push.apple.com",
      "https://a@web.push.apple.com/x",
      "https://web.push.apple.com:8443/x",
      "https://127.0.0.1/x",
      "https://evilnotify.windows.com/x",
      "geen adres",
    ]) expect(isPushEndpoint(bad), bad).toBe(false);
  });

  it("weigert een toestel met rare sleutels", () => {
    expect(subscriptionSchema.safeParse(device).success).toBe(true);
    expect(subscriptionSchema.safeParse({ ...device, auth: "" }).success).toBe(false);
    expect(subscriptionSchema.safeParse({ ...device, p256dh: "<b>".repeat(20) }).success).toBe(false);
  });

  it("slaat een ongeldig toestel over en weigert een extern adres in de melding", () => {
    const claim = { title: "a", body: "b", url: "/postvak", subscriptions: [device, { endpoint: "https://evil.com" }] };
    expect(claimSchema.parse(claim).subscriptions).toEqual([device]);
    expect(claimSchema.safeParse({ ...claim, url: "//evil.com" }).success).toBe(false);
    expect(claimSchema.safeParse(null).success).toBe(false);
  });

  it("ruimt een toestel alleen op bij 404 en 410", () => {
    expect([404, 410, 429, 500, undefined].map(isGone)).toEqual([true, true, false, false, false]);
  });

  it("service worker, manifest en /api/push zijn zonder login bereikbaar, verder niets nieuws", () => {
    for (const p of ["/sw.js", "/manifest.webmanifest", "/api/push"]) expect(isPublicPath(p), p).toBe(true);
    for (const p of ["/instellingen", "/api/pushx", "/postvak"]) expect(isPublicPath(p), p).toBe(false);
  });

  it("anonieme bezoekers mogen in de database alleen een melding ophalen en afronden", () => {
    const sql = readFileSync(join(ROOT, "supabase/migrations/20261223020000_push.sql"), "utf8");
    const toAnon = [...sql.matchAll(/^grant .* to .*anon.*$/gm)].map((m) => m[0]);
    expect(toAnon).toHaveLength(2);
    for (const g of toAnon) expect(g).toMatch(/public\.(claim|finish)_push\(/);
    const functions = [...sql.matchAll(/create or replace function public\.(\w+)/g)].map((m) => m[1]);
    for (const f of functions) expect(sql, f).toMatch(new RegExp(`revoke all on function public\\.${f}\\([^)]*\\) from public, anon, authenticated;`));
  });

  it("de service worker onderschept geen verzoeken", () => {
    expect(readFileSync(join(ROOT, "public/sw.js"), "utf8")).not.toMatch(/"fetch"|caches\./);
  });
});

describe("rechten van n8n", () => {
  it("mag alleen lezen, en toevoegen in mails en voorstellen", () => {
    const sql = readFileSync(join(ROOT, "supabase/migrations/20261223030000_n8n_rechten.sql"), "utf8");
    const grants = [...sql.matchAll(/^grant (.+) on public\.(\w+) to service_role;$/gm)];
    expect(grants.length).toBe(sql.match(/^grant /gm)?.length);
    for (const [, rights, table] of grants) {
      expect(rights, table).toBe(["mails", "ai_inbox"].includes(table) ? "select, insert" : "select");
    }
  });
});
