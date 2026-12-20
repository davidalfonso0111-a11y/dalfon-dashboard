/** Regels voor aanvragen via de landingspage van Dalfon Digital: pure functies, zonder netwerk of database. */

export const KINDS = ["website", "app", "software", "automation", "other"] as const;
export type AanvraagKind = (typeof KINDS)[number];

export const KIND_LABEL: Record<AanvraagKind, string> = {
  website: "Website of landingspage",
  app: "Web- of mobiele app",
  software: "Software op maat of dashboard",
  automation: "Automatisering of AI",
  other: "Iets anders",
};

export const BUDGETS = ["lt1000", "1000-3000", "3000-7500", "gt7500", "unknown"] as const;
export type AanvraagBudget = (typeof BUDGETS)[number];

export const BUDGET_LABEL: Record<AanvraagBudget, string> = {
  lt1000: "Minder dan € 1.000",
  "1000-3000": "€ 1.000 tot € 3.000",
  "3000-7500": "€ 3.000 tot € 7.500",
  gt7500: "Meer dan € 7.500",
  unknown: "Weet ik nog niet",
};

export const TIMINGS = ["asap", "month", "quarter", "flexible"] as const;
export type AanvraagTiming = (typeof TIMINGS)[number];

export const TIMING_LABEL: Record<AanvraagTiming, string> = {
  asap: "Zo snel mogelijk",
  month: "Binnen een maand",
  quarter: "Binnen 1 à 3 maanden",
  flexible: "Geen haast",
};

export const STATUSES = ["new", "contacted", "quoted", "won", "lost"] as const;
export type AanvraagStatus = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<AanvraagStatus, string> = {
  new: "Nieuw",
  contacted: "Contact gehad",
  quoted: "Offerte verstuurd",
  won: "Aangenomen",
  lost: "Afgewezen",
};

/** Statussen die nog werk vragen (bovenaan in het dashboard). */
export const OPEN_STATUSES: readonly AanvraagStatus[] = ["new", "contacted", "quoted"];

export type Aanvraag = {
  id: string;
  name: string;
  email: string;
  company: string | null;
  phone: string | null;
  kind: AanvraagKind;
  budget: AanvraagBudget;
  timing: AanvraagTiming;
  description: string;
  status: AanvraagStatus;
  note: string | null;
  created_at: string;
};

export type AanvraagGroups = { open: Aanvraag[]; closed: Aanvraag[] };

/** Open aanvragen (nieuw, contact, offerte) en afgehandelde (aangenomen, afgewezen). Onbekend = nieuw. */
export function groupAanvragen(items: Aanvraag[]): AanvraagGroups {
  const groups: AanvraagGroups = { open: [], closed: [] };
  for (const item of items) {
    const status = (STATUSES as readonly string[]).includes(item.status) ? item.status : "new";
    (OPEN_STATUSES.includes(status) ? groups.open : groups.closed).push(item);
  }
  return groups;
}

/**
 * De diensten op de landingspage: wat je vandaag al zelf bouwt.
 * Pas deze lijst aan om diensten toe te voegen of te schrappen; de pagina volgt vanzelf.
 */
export const SERVICES: readonly { title: string; text: string; points: readonly string[] }[] = [
  {
    title: "Websites en landingspages",
    text: "Een snelle, moderne site die er op gsm en computer goed uitziet, met je eigen domein.",
    points: ["Bedrijfssite of one-pager", "Aanvraag- en contactformulieren", "Online binnen enkele dagen"],
  },
  {
    title: "Web-apps en dashboards",
    text: "Een eigen app in de browser met login en database, zodat je al je gegevens op één plek ziet.",
    points: ["Klant- en ledenportalen", "Overzichten met grafieken", "Gebruikers en rechten"],
  },
  {
    title: "Automatiseringen",
    text: "Werk dat je elke dag met de hand doet, laten we vanzelf lopen met slimme workflows.",
    points: ["Workflows met n8n", "Koppelingen tussen je tools", "Meldingen en rapporten"],
  },
  {
    title: "AI-assistenten en chatbots",
    text: "Een assistent die vragen beantwoordt, taken klaarzet of berichten voor je opstelt.",
    points: ["Telegram- en webchatbots", "AI die mails en documenten verwerkt", "Op maat van je bedrijf"],
  },
  {
    title: "Koppelingen en API's",
    text: "Je systemen laten praten met elkaar: bank, betalingen, mail of andere software.",
    points: ["Betaal- en bankkoppelingen", "Data uit externe diensten", "Veilig en alleen-lezen waar het kan"],
  },
  {
    title: "Software op maat",
    text: "Iets specifieks nodig dat nog niet bestaat? Dan bouwen we het, stap voor stap.",
    points: ["Interne tools", "Prototypes en MVP's", "Uitbreidingen op bestaande apps"],
  },
];

/** Domeinen die rechtstreeks de landingspage tonen (zodra ze in Vercel gekoppeld zijn). */
export const LANDING_HOSTS = ["dalfonwork.shop", "www.dalfonwork.shop"] as const;
export const LANDING_PATH = "/digital";

/** Op een landingsdomein toont de voorpagina de landingspage. Anders: niets herschrijven (null). */
export function landingRewrite(host: string | null | undefined, pathname: string): string | null {
  if (!host) return null;
  const bare = host.toLowerCase().split(":")[0];
  if (!(LANDING_HOSTS as readonly string[]).includes(bare)) return null;
  return pathname === "/" ? LANDING_PATH : null;
}
