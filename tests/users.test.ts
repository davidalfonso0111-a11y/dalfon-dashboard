import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import {
  FEATURES,
  MENU_PATHS,
  canOpen,
  canUse,
  isPublicPath,
  parseFeatures,
  routeNeed,
} from "@/lib/auth-rules";
import { createUserSchema, featuresFromForm, generatePassword, passwordSchema, userIdSchema } from "@/lib/admin/logic";
import { moveVisibleSection, visibleSections, type SectionId } from "@/lib/today-layout/logic";

const admin = { isAdmin: true, features: [...FEATURES] } as const;
const nobody = { isAdmin: false, features: [] } as const;
const tradingOnly = { isAdmin: false, features: ["trading"] } as const;

describe("functies per gebruiker", () => {
  it("parseert alleen bekende functies, zonder dubbelen, in vaste volgorde", () => {
    expect(parseFeatures(["trading", "tasks", "tasks", "hacker", 5, null])).toEqual(["tasks", "trading"]);
    expect(parseFeatures("tasks")).toEqual([]);
    expect(parseFeatures(undefined)).toEqual([]);
  });

  it("de superadmin mag alles, een nieuwe gebruiker niets", () => {
    for (const f of FEATURES) {
      expect(canUse(admin, f)).toBe(true);
      expect(canUse(nobody, f)).toBe(false);
    }
    expect(canUse(tradingOnly, "trading")).toBe(true);
    expect(canUse(tradingOnly, "payments")).toBe(false);
  });

  it("Vandaag en Instellingen zijn voor iedereen, postvak/n8n/gebruikers alleen voor de superadmin", () => {
    expect(canOpen(nobody, "/")).toBe(true);
    expect(canOpen(nobody, "/instellingen")).toBe(true);
    for (const path of ["/postvak", "/voorstellen", "/n8n", "/gebruikers", "/gebruikers/x"]) {
      expect(routeNeed(path)).toBe("admin");
      expect(canOpen(admin, path)).toBe(true);
      expect(canOpen({ isAdmin: false, features: [...FEATURES] }, path)).toBe(false);
    }
  });

  it("elke functiepagina vraagt de juiste functie, ook voor onderliggende pagina's", () => {
    expect(routeNeed("/taken")).toBe("tasks");
    expect(routeNeed("/ideeen/image/abc")).toBe("ideas");
    expect(routeNeed("/projecten")).toBe("projects");
    expect(routeNeed("/betalingen")).toBe("payments");
    expect(routeNeed("/trading/certificaten")).toBe("trading");
    expect(routeNeed("/trading/export")).toBe("trading");
    expect(canOpen(tradingOnly, "/trading/certificaten")).toBe(true);
    expect(canOpen(tradingOnly, "/taken")).toBe(false);
    // Een pad dat er alleen op lijkt, telt niet mee.
    expect(routeNeed("/takenlijst")).toBe(null);
  });

  it("het menu bevat precies de bekende pagina's en /geen-toegang is publiek", () => {
    const nav = readFileSync(join(__dirname, "../src/components/nav.tsx"), "utf8");
    const hrefs = [...nav.matchAll(/href: "([^"]+)"/g)].map((m) => m[1]);
    expect(hrefs).toEqual([...MENU_PATHS]);
    expect(isPublicPath("/geen-toegang")).toBe(true);
    expect(isPublicPath("/gebruikers")).toBe(false);
  });

  it("verbergt blokken op Vandaag waar de gebruiker geen recht op heeft", () => {
    const order: SectionId[] = ["news", "tasks", "payments"];
    expect(visibleSections(order, admin)).toEqual(order);
    expect(visibleSections(order, nobody)).toEqual([]);
    expect(visibleSections(order, tradingOnly)).toEqual(["news"]);
  });

  it("verschuift alleen zichtbare blokken en laat verborgen blokken staan", () => {
    const full: SectionId[] = ["news", "tasks", "payments"];
    const user = { isAdmin: false, features: ["trading", "payments"] } as const; // taken verborgen
    expect(visibleSections(full, user)).toEqual(["news", "payments"]);
    expect(moveVisibleSection(full, user, "payments", "up")).toEqual(["payments", "tasks", "news"]);
  });
});

describe("gebruikersbeheer: invoer", () => {
  it("eist een geldig e-mailadres en een wachtwoord van minstens 12 tekens", () => {
    expect(createUserSchema.safeParse({ email: "a@b.be", password: "x".repeat(12) }).success).toBe(true);
    expect(createUserSchema.safeParse({ email: "geen-mail", password: "x".repeat(12) }).success).toBe(false);
    expect(passwordSchema.safeParse("kort").success).toBe(false);
    expect(passwordSchema.safeParse("x".repeat(201)).success).toBe(false);
  });

  it("accepteert alleen een geldig gebruikers-ID", () => {
    expect(userIdSchema.safeParse("11111111-2222-4333-8444-555555555555").success).toBe(true);
    expect(userIdSchema.safeParse("1; drop table").success).toBe(false);
  });

  it("neemt uit een formulier alleen bekende functies over", () => {
    const fd = new FormData();
    fd.append("features", "tasks");
    fd.append("features", "admin");
    fd.append("features", "trading");
    expect(featuresFromForm(fd)).toEqual(["tasks", "trading"]);
  });

  it("bedenkt een willekeurig wachtwoord van de juiste lengte zonder verwarrende tekens", () => {
    const rnd = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) % 256);
    const pw = generatePassword(rnd, 16);
    expect(pw).toHaveLength(16);
    expect(pw).not.toMatch(/[0OIl1]/);
    expect(generatePassword(rnd, 24)).toHaveLength(24);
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

describe("gebruikersbeheer: beveiliging", () => {
  const users = read(join(SRC, "lib/admin/users.ts"));

  it("elke functie in het gebruikersbeheer controleert eerst dat de aanvrager de superadmin is", () => {
    const parts = users.split(/export async function /).slice(1);
    expect(parts.length).toBe(5);
    for (const part of parts) {
      expect(part.slice(0, 400), part.slice(0, 30)).toMatch(/await requireAdmin\(\)/);
    }
  });

  it("alleen het gebruikersbeheer gebruikt de beheer-API van Supabase Auth", () => {
    for (const f of files) {
      if (rel(f) === "lib/admin/users.ts") continue;
      expect(read(f), rel(f)).not.toMatch(/\.auth\.admin/);
    }
  });

  it("wijzigen en verwijderen kan nooit de superadmin of een niet-beheerd account raken", () => {
    expect(users).toMatch(/allowedUserId\(\)\?\.toLowerCase\(\)/);
    expect(users).toMatch(/ids\.has\(id\)/);
    expect((users.match(/guardTarget\(/g) ?? []).length).toBeGreaterThanOrEqual(4); // definitie + 3 gebruikers
    for (const m of users.matchAll(/\.update\(/g)) {
      expect(users.slice(m.index, users.indexOf(";", m.index))).toContain('.eq("user_id", target)');
    }
  });

  it("alle pagina's en acties in het gebruikersscherm zijn alleen voor de superadmin", () => {
    for (const f of files.filter((f) => rel(f).startsWith("app/(app)/gebruikers/"))) {
      const src = read(f);
      if (f.endsWith("actions.ts")) {
        const parts = src.split(/export async function /).slice(1);
        for (const part of parts) expect(part, rel(f)).toMatch(/await requireAdmin\(\)/);
      } else {
        expect(src, rel(f)).toMatch(/await requireAdmin\(\)/);
      }
    }
  });

  it("postvak en n8n zijn alleen voor de superadmin", () => {
    for (const f of files.filter((f) => /^app\/\(app\)\/(postvak|voorstellen|n8n)\//.test(rel(f)))) {
      expect(read(f), rel(f)).toMatch(/await requireAdmin\(\)/);
      expect(read(f), rel(f)).not.toMatch(/requireFeature|requireUser/);
    }
    expect(read(join(SRC, "lib/ai-inbox/data.ts"))).not.toMatch(/requireFeature|requireUser/);
    expect(read(join(SRC, "lib/mails/data.ts"))).not.toMatch(/requireFeature|requireUser/);
  });

  it("elke functiemap controleert de bijbehorende functie, en nooit alleen 'ingelogd'", () => {
    const map: Record<string, string> = {
      "app/(app)/taken/": "tasks",
      "app/(app)/ideeen/": "ideas",
      "app/(app)/projecten/": "projects",
      "app/(app)/betalingen/": "payments",
      "app/(app)/trading/": "trading",
      "app/(app)/boekhouding/": "accounting",
      "lib/tasks/data.ts": "tasks",
      "lib/ideas/data.ts": "ideas",
      "lib/projects/data.ts": "projects",
      "lib/payments/data.ts": "payments",
      "lib/trading/data.ts": "trading",
      "lib/certificates/data.ts": "trading",
      "lib/ledger/data.ts": "accounting",
    };
    let checked = 0;
    for (const f of files) {
      for (const [prefix, feature] of Object.entries(map)) {
        if (!rel(f).startsWith(prefix)) continue;
        const src = read(f);
        if (!/require(User|Feature|Admin)\(/.test(src) && !/requireFeature/.test(src)) continue;
        if (rel(f) === "app/(app)/projecten/actions.ts") {
          // setProjectRepo gebruikt het GitHub-token van de beheerder.
          expect(src).toMatch(/requireAdmin/);
        }
        expect(src, rel(f)).toMatch(new RegExp(`requireFeature\\("${feature}"\\)`));
        expect(src, rel(f)).not.toMatch(/requireUser\(/);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(15);
  });

  it("de GitHub-lezer en -koppeling zijn alleen voor de superadmin", () => {
    expect(read(join(SRC, "lib/github/client.ts"))).toMatch(/!viewer\?\.isAdmin/);
    expect(read(join(SRC, "lib/projects/data.ts"))).toMatch(/user\.isAdmin/);
  });

  it("gegevens van gebruikers blijven gescheiden: elke tabel heeft een eigen-rij-beleid in de migraties", () => {
    const dir = join(__dirname, "../supabase/migrations");
    const sql = readdirSync(dir).map((n) => readFileSync(join(dir, n), "utf8")).join("\n");
    const tables = [...sql.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
    expect(tables.length).toBeGreaterThan(8);
    for (const t of tables) {
      expect(sql, t).toMatch(new RegExp(`alter table public\\.${t} enable row level security`));
      expect(sql, t).toMatch(new RegExp(`on public\\.${t}[\\s\\S]{0,120}?auth\\.uid\\(\\)`));
    }
    // Niemand behalve de server kan in user_access schrijven.
    expect(sql).toMatch(/revoke all on public\.user_access from authenticated/);
    expect(sql).toMatch(/grant select on public\.user_access to authenticated/);
  });
});
