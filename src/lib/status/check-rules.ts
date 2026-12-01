/**
 * Pure regels voor de online-check. Geen netwerk, geen server-only: volledig testbaar.
 */

export const LINK_KINDS = ["website", "api", "admin", "n8n", "other"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

export const KIND_LABELS: Record<LinkKind, string> = {
  website: "Website",
  api: "API",
  admin: "Beheer",
  n8n: "n8n",
  other: "Overig",
};

export type CheckResult = {
  /** unknown = de check zelf kon niet uitgevoerd worden. Nooit groen. */
  state: "ok" | "down" | "unknown";
  statusCode: number | null;
  ms: number | null;
  detail: string;
  checkedAt: string;
};

export type UrlCheck = { ok: true; url: string } | { ok: false; reason: string };

const BLOCKED_SUFFIXES = [
  ".local",
  ".localhost",
  ".internal",
  ".lan",
  ".home",
  ".corp",
  ".intranet",
];

/**
 * De server bezoekt alleen URL's die voldoen aan deze regels:
 * https, een gewone domeinnaam (geen IP-adres, geen intern netwerk),
 * standaardpoort, geen gebruikersnaam of wachtwoord in de URL.
 * Zo kan de statuscheck nooit gebruikt worden om je eigen netwerk of
 * een andere dienst af te tasten.
 */
export function validateCheckUrl(raw: string): UrlCheck {
  const value = raw.trim();
  if (value.length === 0) return { ok: false, reason: "Vul een adres in." };
  if (value.length > 500) return { ok: false, reason: "Dit adres is te lang." };

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, reason: "Dit is geen geldig adres. Begin met https://" };
  }

  if (url.protocol !== "https:") {
    return { ok: false, reason: "Alleen adressen die met https:// beginnen." };
  }
  if (url.username || url.password) {
    return { ok: false, reason: "Zet geen gebruikersnaam of wachtwoord in het adres." };
  }
  if (url.port !== "" && url.port !== "443") {
    return { ok: false, reason: "Alleen de standaardpoort is toegestaan." };
  }

  const host = url.hostname.toLowerCase();
  const isIpv4 = /^\d{1,3}(\.\d{1,3}){3}$/.test(host);
  const isIpv6 = host.startsWith("[") || host.includes(":");
  if (isIpv4 || isIpv6) {
    return { ok: false, reason: "Gebruik een domeinnaam, geen IP-adres." };
  }
  if (host === "localhost" || !host.includes(".")) {
    return { ok: false, reason: "Gebruik een publieke domeinnaam." };
  }
  if (BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) {
    return { ok: false, reason: "Interne adressen zijn niet toegestaan." };
  }

  return { ok: true, url: url.href };
}

/**
 * Welke URL wordt echt gecontroleerd?
 * Bij n8n het officiële statusadres /healthz op hetzelfde domein,
 * niet de inlogpagina. Anders precies het adres dat je invulde.
 */
export function checkTarget(kind: LinkKind, url: string): string {
  if (kind === "n8n") return new URL("/healthz", url).href;
  return url;
}

/**
 * Wat betekent een HTTP-antwoord?
 * - 2xx en 3xx: de server antwoordt → online
 * - 401, 403, 405, 429: de server leeft en beschermt zichzelf → online
 * - alles anders (o.a. 404, 502, 503): niet online
 *
 * Een 404 telt dus als "niet online": Vercel en Railway geven dat antwoord
 * ook als een project verwijderd of gestopt is.
 */
export function classifyHttpStatus(status: number): "ok" | "down" {
  if (status >= 200 && status < 400) return "ok";
  if ([401, 403, 405, 429].includes(status)) return "ok";
  return "down";
}

/** Netwerkfouten van Node omzetten naar een korte Nederlandse uitleg. */
export function describeNetworkError(code: string | undefined, name?: string): string {
  if (name === "TimeoutError" || name === "AbortError") return "Geen antwoord (time-out)";
  switch (code) {
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return "Domein niet gevonden";
    case "ECONNREFUSED":
      return "Verbinding geweigerd";
    case "ECONNRESET":
    case "UND_ERR_SOCKET":
      return "Verbinding verbroken";
    case "ETIMEDOUT":
    case "UND_ERR_CONNECT_TIMEOUT":
      return "Geen antwoord (time-out)";
    case "CERT_HAS_EXPIRED":
      return "Certificaat verlopen";
    case "DEPTH_ZERO_SELF_SIGNED_CERT":
    case "SELF_SIGNED_CERT_IN_CHAIN":
    case "UNABLE_TO_VERIFY_LEAF_SIGNATURE":
    case "ERR_TLS_CERT_ALTNAME_INVALID":
      return "Certificaat ongeldig";
    default:
      return "Geen verbinding";
  }
}
