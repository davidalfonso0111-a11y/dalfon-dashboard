import "server-only";

/**
 * Centrale, gevalideerde toegang tot omgevingsvariabelen.
 * Alleen de Supabase-URL en de publishable key mogen NEXT_PUBLIC_ zijn:
 * die zijn ontworpen om publiek te zijn en worden beschermd door Row Level Security.
 */

function read(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() !== "" ? value.trim() : undefined;
}

function required(name: string): string {
  const value = read(name);
  if (!value) {
    // Bewust geen waarde loggen, alleen de naam.
    throw new Error(`Omgevingsvariabele ontbreekt: ${name}`);
  }
  return value;
}

export function supabaseConfig() {
  return {
    url: required("NEXT_PUBLIC_SUPABASE_URL"),
    publishableKey: required("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
  };
}

/** De enige gebruikers-ID die toegang krijgt. Ontbreekt hij, dan krijgt niemand toegang. */
export function allowedUserId(): string | undefined {
  return read("ALLOWED_USER_ID");
}

/** Publieke basis-URL van de app, gebruikt voor links in e-mails (wachtwoord-reset). */
export function siteUrl(): string {
  return required("SITE_URL").replace(/\/+$/, "");
}

/**
 * Alleen-lezen GitHub-token (fine-grained, Contents: Read-only). Optioneel:
 * ontbreekt hij, dan toont de app bij een koppeling gewoon een melding.
 */
export function githubToken(): string | undefined {
  return read("GITHUB_TOKEN");
}

/**
 * Vercel-token (alleen op de server). Optioneel: ontbreekt hij, dan toont Projecten een uitleg.
 * Wordt enkel gebruikt om te LEZEN (projecten en deploys).
 */
export function vercelToken(): string | undefined {
  return read("VERCEL_API_TOKEN");
}

/** Optioneel: het team-ID ("team_…") waar je Vercel-projecten in staan. Ongeldig = genegeerd. */
export function vercelTeamId(): string | undefined {
  const value = read("VERCEL_TEAM_ID");
  return value && /^team_[A-Za-z0-9]{6,64}$/.test(value) ? value : undefined;
}

/**
 * Wise personal API token, alleen-lezen (alleen op de server). Optioneel: ontbreekt hij,
 * dan toont Financiën een uitleg. Wordt enkel gebruikt om saldi en koersen te LEZEN.
 */
export function wiseToken(): string | undefined {
  return read("WISE_API_TOKEN");
}

/** Optioneel: je Wise-profiel-ID (alleen cijfers). Leeg = automatisch je persoonlijke profiel. */
export function wiseProfileId(): string | undefined {
  const value = read("WISE_PROFILE_ID");
  return value && /^\d{1,15}$/.test(value) ? value : undefined;
}

/**
 * Optioneel: je eigen bitcoin-wallet, alleen PUBLIEKE gegevens: adressen en/of een xpub/ypub/zpub
 * (bv. uit Ledger Live), gescheiden door komma's. Nooit je 24 woorden of een private key.
 */
export function btcWallet(): string | undefined {
  return read("BTC_WALLET");
}

/**
 * Standaard: de alleen-lezen statusworkflow op je VPS-n8n
 * ("Dashboard – Workflowstatus (alleen lezen)", webhook /webhook/dashboard-workflows).
 */
export const DEFAULT_N8N_STATUS_URL = "https://reginia-chronogrammatic-elidia.ngrok-free.dev/webhook/dashboard-workflows";

/**
 * Adres(sen) die de n8n-status leveren. Zonder N8N_STATUS_URL in Vercel wordt de statusworkflow
 * op je VPS gebruikt. Geen sleutel nodig.
 */
export function n8nStatusUrl(): string | undefined {
  return read("N8N_STATUS_URL") ?? DEFAULT_N8N_STATUS_URL;
}

/**
 * Eén of meer statusadressen in N8N_STATUS_URL, gescheiden door komma's of spaties
 * (bv. één per n8n). Maximaal 5.
 */
export function n8nStatusUrls(): string[] {
  const raw = n8nStatusUrl();
  if (!raw) return [];
  return raw
    .split(/[,\s]+/)
    .map((u) => u.trim())
    .filter(Boolean)
    .slice(0, 5);
}


/**
 * Welke n8n-instanties getoond worden, als lijst van sleutels gescheiden door komma's.
 * Zonder N8N_INSTANCES (of met *) worden alle instanties getoond.
 */
export function n8nInstanceFilter(): string[] | undefined {
  const raw = read("N8N_INSTANCES");
  if (!raw || raw.trim() === "*") return undefined;
  const keys = raw
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);
  return keys.length > 0 ? keys : undefined;
}

/**
 * Alleen voor de alleen-lezen bot-adressen (/api/bot/…): een lange geheime sleutel die n8n
 * meestuurt. Korter dan 32 tekens telt als "niet ingesteld", dus faalt gesloten.
 */
export function botApiKey(): string | undefined {
  const value = read("BOT_API_KEY");
  return value && value.length >= 32 ? value : undefined;
}

/**
 * Supabase-sleutel met volledige rechten. Wordt ALLEEN gebruikt door src/lib/bot/db.ts, dat
 * enkel kan lezen uit een vaste lijst tabellen. Zie README, hoofdstuk "Bot".
 */
export function serviceRoleKey(): string | undefined {
  return read("SUPABASE_SERVICE_ROLE_KEY");
}

/**
 * Mailkoppeling (optioneel): het adres van de beveiligde webhook in je eigen n8n die een mail verstuurt,
 * en de geheime sleutel die de app daarbij meestuurt. Zie README, hoofdstuk "AI-postvak".
 */
export function mailWebhookUrl(): string | undefined {
  return read("MAIL_WEBHOOK_URL");
}

export function mailWebhookKey(): string | undefined {
  const value = read("MAIL_WEBHOOK_KEY");
  return value && value.length >= 32 ? value : undefined;
}

/**
 * Optioneel: de clips uit je AI Clipper (n8n-workflow "03 Dashboard API").
 * AICLIPPER_FEED_URL: https://…/webhook/clipper-dashboard. AICLIPPER_FEED_KEY: dezelfde geheime sleutel als in die workflow.
 */
/** Standaard: de feed op je VPS (workflow "AI Clipper – Dashboard feed (Studio)"). Overschrijfbaar via AICLIPPER_FEED_URL. */
const DEFAULT_AICLIPPER_FEED_URL = "https://reginia-chronogrammatic-elidia.ngrok-free.dev/webhook/clipper-dashboard";

export function aiclipperFeedUrl(): string | undefined {
  const value = read("AICLIPPER_FEED_URL");
  if (!value) return DEFAULT_AICLIPPER_FEED_URL;
  return /^https:\/\/[^\s?#]+$/.test(value) ? value : undefined;
}

export function aiclipperFeedKey(): string | undefined {
  const value = read("AICLIPPER_FEED_KEY");
  return value && value.length >= 16 ? value : undefined;
}

/**
 * Sleutelpaar voor meldingen (VAPID). De publieke sleutel gaat via de server naar de browser; de geheime
 * wordt alleen door lib/push/send.ts gebruikt. Ontbreekt er één, dan staan meldingen uit.
 */
export function pushKeys(): { publicKey: string; privateKey: string } | undefined {
  const publicKey = read("VAPID_PUBLIC_KEY");
  const privateKey = read("VAPID_PRIVATE_KEY");
  if (!publicKey || !privateKey) return undefined;
  if (!/^[A-Za-z0-9_-]{87}$/.test(publicKey) || !/^[A-Za-z0-9_-]{43}$/.test(privateKey)) return undefined;
  return { publicKey, privateKey };
}

/** Optioneel: Tavily-sleutel om je verbruik te tonen in Tokens (alleen GET naar api.tavily.com/usage). */
export function tavilyApiKey(): string | undefined {
  const value = read("TAVILY_API_KEY");
  return value && value.length >= 20 ? value : undefined;
}

/** Optioneel: OpenAI admin-sleutel (sk-admin-…) om de kosten van deze maand te tonen in Tokens. */
export function openAiAdminKey(): string | undefined {
  const value = read("OPENAI_ADMIN_KEY");
  return value && value.length >= 20 ? value : undefined;
}

/**
 * Optioneel: n8n-webhook die elke nieuwe lead van de homepage krijgt (bv. om je te mailen).
 * Alleen https. N8N_WEBHOOK_KEY (optioneel, minstens 16 tekens) gaat mee als header x-dalfon-key.
 */
export function leadWebhookUrl(): string | undefined {
  const value = read("N8N_WEBHOOK_URL");
  return value && /^https:\/\/[^\s]+$/.test(value) ? value : undefined;
}

export function leadWebhookKey(): string | undefined {
  const value = read("N8N_WEBHOOK_KEY");
  return value && value.length >= 16 ? value : undefined;
}
