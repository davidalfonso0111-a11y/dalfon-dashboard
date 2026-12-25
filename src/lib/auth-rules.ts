/**
 * Pure toegangsregels, los van Next.js en Supabase zodat ze getest kunnen worden.
 */

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Faalt gesloten: zonder geldige toegelaten ID of zonder gebruiker → geen toegang.
 */
export function isAllowedUser(
  userId: string | null | undefined,
  allowedId: string | null | undefined,
): boolean {
  if (!userId || !allowedId) return false;
  if (!UUID_RE.test(allowedId)) return false;
  return userId.toLowerCase() === allowedId.toLowerCase();
}

/** Functies die de superadmin per gebruiker aan of uit kan zetten. Vandaag en Instellingen zijn voor iedereen. */
export const FEATURES = ["tasks", "ideas", "projects", "payments", "trading", "accounting", "clipping"] as const;
export type Feature = (typeof FEATURES)[number];

export const FEATURE_LABEL: Record<Feature, string> = {
  tasks: "Taken",
  ideas: "Ideeën",
  projects: "Projecten",
  payments: "Betalingen",
  trading: "Trading en certificaten",
  accounting: "Boekhouding en Financiën",
  clipping: "AI Clipper",
};

export function isFeature(value: unknown): value is Feature {
  return typeof value === "string" && (FEATURES as readonly string[]).includes(value);
}

/** Alleen bekende functies, zonder dubbelen, in vaste volgorde. Onbekend = genegeerd. */
export function parseFeatures(value: unknown): Feature[] {
  if (!Array.isArray(value)) return [];
  const set = new Set(value.filter(isFeature));
  return FEATURES.filter((f) => set.has(f));
}

export type Access = { isAdmin: boolean; features: readonly Feature[] };

export function canUse(access: Access, feature: Feature): boolean {
  return access.isAdmin || access.features.includes(feature);
}

/** Wat een pagina nodig heeft: een functie, "admin" (alleen superadmin) of niets (null). */
export type Need = Feature | "admin" | null;

const ROUTE_NEEDS: readonly { prefix: string; need: Need }[] = [
  { prefix: "/taken", need: "tasks" },
  { prefix: "/ideeen", need: "ideas" },
  { prefix: "/projecten", need: "projects" },
  { prefix: "/betalingen", need: "payments" },
  { prefix: "/trading", need: "trading" },
  { prefix: "/financien", need: "accounting" },
  { prefix: "/clipping", need: "clipping" },
  { prefix: "/boekhouding", need: "accounting" },
  { prefix: "/aanvragen", need: "admin" },
  { prefix: "/agenda", need: "admin" },
  { prefix: "/postvak", need: "admin" },
  { prefix: "/voorstellen", need: "admin" },
  { prefix: "/logboek", need: "admin" },
  { prefix: "/n8n", need: "admin" },
  { prefix: "/tokens", need: "admin" },
  { prefix: "/gebruikers", need: "admin" },
];

/** Alle menu-pagina's, in menuvolgorde (de navigatie moet hier exact mee overeenkomen; een test bewaakt dat). */
export const MENU_PATHS = [
  "/", "/taken", "/agenda", "/ideeen", "/projecten", "/projecten/portfolio", "/clipping", "/trading", "/financien", "/boekhouding", "/betalingen", "/aanvragen",
  "/postvak", "/voorstellen", "/logboek", "/n8n", "/tokens", "/gebruikers", "/instellingen",
] as const;

export function routeNeed(pathname: string): Need {
  const hit = ROUTE_NEEDS.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
  return hit ? hit.need : null;
}

export function canOpen(access: Access, pathname: string): boolean {
  const need = routeNeed(pathname);
  if (need === null) return true;
  if (need === "admin") return access.isAdmin;
  return canUse(access, need);
}

/** Paden die zonder login bereikbaar zijn. */
export const PUBLIC_PATHS = [
  "/login",
  "/wachtwoord-vergeten",
  "/auth/callback",
  // Ingelogd zonder toegang (bv. account ingetrokken): uitleg en uitloggen.
  "/geen-toegang",
  // Publieke landingspage van Dalfon Digital met aanvraagformulier (alleen toevoegen, nooit lezen).
  "/digital",
  // Leads van de homepage (formulier en assistent): alleen toevoegen, nooit lezen.
  "/api/lead",
  // De bot-adressen controleren zelf een geheime sleutel (zie lib/bot/auth.ts); zonder die
  // sleutel geven ze niets terug. Alleen-lezen.
  "/api/bot",
  // De database tikt dit aan als er een melding klaarstaat; het eenmalige ID is de sleutel (zie lib/push/send.ts).
  "/api/push",
  // Bestanden voor de app op het beginscherm. Zonder gegevens.
  "/sw.js",
  "/manifest.webmanifest",
] as const;

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
}

/**
 * Maakt een doorverwijspad veilig: alleen interne paden, nooit naar een ander domein.
 */
export function safeRedirectPath(
  value: string | null | undefined,
  fallback = "/",
): string {
  if (!value) return fallback;
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\r\n\t]/.test(value)) return fallback;
  return value;
}
