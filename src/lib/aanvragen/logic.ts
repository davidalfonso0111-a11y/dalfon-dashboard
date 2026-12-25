/** Regels voor leads van de DALFON-homepage (formulier en assistent): pure functies, zonder netwerk of database. */

export const KINDS = ["website", "webshop", "app", "chatbot", "automation", "meeting", "other"] as const;
export type LeadKind = (typeof KINDS)[number];

export const KIND_LABEL: Record<LeadKind, string> = {
  website: "Website",
  webshop: "Webshop",
  app: "App",
  chatbot: "AI-chatbot",
  automation: "Automatisering",
  meeting: "Gesprek of offerte",
  other: "Iets anders",
};

/** Placeholders, pas aan naar je eigen prijzen. */
export const BUDGETS = ["lt2500", "2500-7500", "7500-15000", "gt15000", "unknown"] as const;
export type LeadBudget = (typeof BUDGETS)[number];

export const BUDGET_LABEL: Record<LeadBudget, string> = {
  lt2500: "< € 2.500",
  "2500-7500": "€ 2.500 – 7.500",
  "7500-15000": "€ 7.500 – 15.000",
  gt15000: "> € 15.000",
  unknown: "Weet ik nog niet",
};

export const TIMINGS = ["asap", "1-3m", "later", "unknown"] as const;
export type LeadTiming = (typeof TIMINGS)[number];

export const TIMING_LABEL: Record<LeadTiming, string> = {
  asap: "Zo snel mogelijk",
  "1-3m": "1–3 maanden",
  later: "Later",
  unknown: "Niet opgegeven",
};

export const SOURCES = ["form", "assistant"] as const;
export type LeadSource = (typeof SOURCES)[number];

export const SOURCE_LABEL: Record<LeadSource, string> = {
  form: "Contactformulier",
  assistant: "DALFON AI",
};

export const STATUSES = ["new", "contacted", "quoted", "won", "lost"] as const;
export type LeadStatus = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "Nieuw",
  contacted: "Contact gehad",
  quoted: "Offerte verstuurd",
  won: "Aangenomen",
  lost: "Afgewezen",
};

/** Statussen die nog werk vragen (bovenaan in het dashboard). */
export const OPEN_STATUSES: readonly LeadStatus[] = ["new", "contacted", "quoted"];

export type Lead = {
  id: string;
  source: LeadSource;
  name: string;
  email: string;
  company: string | null;
  phone: string | null;
  kind: LeadKind;
  budget: LeadBudget;
  timing: LeadTiming;
  message: string | null;
  details: Record<string, string>;
  status: LeadStatus;
  note: string | null;
  created_at: string;
};

export type LeadGroups = { open: Lead[]; closed: Lead[] };

/** Open leads (nieuw, contact, offerte) en afgehandelde (aangenomen, afgewezen). Onbekend = nieuw. */
export function groupLeads(items: Lead[]): LeadGroups {
  const groups: LeadGroups = { open: [], closed: [] };
  for (const item of items) {
    const status = (STATUSES as readonly string[]).includes(item.status) ? item.status : "new";
    (OPEN_STATUSES.includes(status) ? groups.open : groups.closed).push(item);
  }
  return groups;
}

/** De keuzes uit de assistent als leesbare regels, in vaste volgorde, zonder lege waarden. */
export function detailLines(details: unknown): { key: string; value: string }[] {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  return Object.entries(details as Record<string, unknown>)
    .filter((e): e is [string, string] => typeof e[1] === "string" && e[1].trim() !== "")
    .map(([key, value]) => ({ key, value }));
}

/** Domeinen die rechtstreeks de homepage tonen (zodra ze in Vercel gekoppeld zijn). */
export const LANDING_HOSTS = ["dalfonwork.shop", "www.dalfonwork.shop"] as const;
export const LANDING_PATH = "/digital";

/** Op een landingsdomein toont de voorpagina de homepage. Anders: niets herschrijven (null). */
export function landingRewrite(host: string | null | undefined, pathname: string): string | null {
  if (!host) return null;
  const bare = host.toLowerCase().split(":")[0];
  if (!(LANDING_HOSTS as readonly string[]).includes(bare)) return null;
  return pathname === "/" ? LANDING_PATH : null;
}

/** Het dashboard zelf. Inloggen op het landingsdomein zou op de website uitkomen (daar is "/" de homepage). */
export const APP_ORIGIN = "https://app.dalfonwork.shop";

export function appLoginRedirect(host: string | null | undefined, pathname: string): string | null {
  if (!host) return null;
  const bare = host.toLowerCase().split(":")[0];
  if (!(LANDING_HOSTS as readonly string[]).includes(bare)) return null;
  return pathname === "/login" || pathname === "/wachtwoord-vergeten" ? `${APP_ORIGIN}${pathname}` : null;
}
