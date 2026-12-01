import { daysBetween } from "@/lib/dates";

/** Een sleutel of token zoals de app hem kent. De geheime waarde staat hier NOOIT in. */
export type Credential = {
  id: string;
  name: string;
  purpose: string | null;
  location: string | null;
  expires_on: string | null;
  note: string | null;
};

/** Binnen zoveel dagen geldt een sleutel als "vervalt binnenkort". */
export const SOON_DAYS = 14;

export type ExpiryStatus = "expired" | "soon" | "ok" | "none";

export const EXPIRY_LABEL: Record<ExpiryStatus, string> = {
  expired: "Verlopen",
  soon: "Vervalt binnenkort",
  ok: "Geldig",
  none: "Geen vervaldatum",
};

export function expiryStatus(expiresOn: string | null, today: string): ExpiryStatus {
  if (!expiresOn) return "none";
  const days = daysBetween(today, expiresOn);
  if (days < 0) return "expired";
  if (days <= SOON_DAYS) return "soon";
  return "ok";
}

/** "vandaag", "morgen", "over 5 dagen", "3 dagen geleden". */
export function expiryText(expiresOn: string, today: string): string {
  const days = daysBetween(today, expiresOn);
  if (days === 0) return "vervalt vandaag";
  if (days === 1) return "vervalt morgen";
  if (days > 1) return `vervalt over ${days} dagen`;
  if (days === -1) return "gisteren verlopen";
  return `${-days} dagen geleden verlopen`;
}

/** Eerst wat het snelst vervalt (verlopen bovenaan), zonder datum onderaan, verder op naam. */
export function sortCredentials(list: Credential[]): Credential[] {
  return [...list].sort((a, b) => {
    if (a.expires_on && b.expires_on && a.expires_on !== b.expires_on) return a.expires_on < b.expires_on ? -1 : 1;
    if (a.expires_on && !b.expires_on) return -1;
    if (!a.expires_on && b.expires_on) return 1;
    return a.name.localeCompare(b.name, "nl");
  });
}

/** Hoeveel sleutels aandacht vragen (verlopen of binnenkort). */
export function needsAttention(list: Pick<Credential, "expires_on">[], today: string): number {
  return list.filter((c) => {
    const s = expiryStatus(c.expires_on, today);
    return s === "expired" || s === "soon";
  }).length;
}

/** De laatste datum die nog als "binnenkort" telt (vandaag + SOON_DAYS), als YYYY-MM-DD. */
export function soonCutoff(today: string): string {
  const [y, m, d] = today.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + SOON_DAYS));
  return date.toISOString().slice(0, 10);
}
