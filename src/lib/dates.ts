/**
 * Datumhulpjes. Opslag gebeurt in UTC (tijdstippen) of als kalenderdatum (deadlines);
 * weergave en "vandaag" altijd in Belgische tijd.
 */

export const TIME_ZONE = "Europe/Brussels";

/** Vandaag als YYYY-MM-DD in Belgische tijd. */
export function todayISO(now: Date = new Date()): string {
  // en-CA geeft het formaat YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Is dit een echte kalenderdatum (geen 2026-02-31)? */
export function isValidISODate(value: string): boolean {
  if (!ISO_DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

/** Aantal dagen van `from` tot `to` (beide YYYY-MM-DD). Positief = in de toekomst. */
export function daysBetween(from: string, to: string): number {
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const ms = Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd);
  return Math.round(ms / 86_400_000);
}

/** "maandag 12 oktober" */
export function formatLongDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("nl-BE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** "za 18 okt" (of met jaartal als het niet dit jaar is) */
export function formatShortDate(iso: string, today: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  const sameYear = today.slice(0, 4) === iso.slice(0, 4);
  return new Intl.DateTimeFormat("nl-BE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: sameYear ? undefined : "numeric",
    timeZone: "UTC",
  })
    .format(new Date(Date.UTC(y, m - 1, d)))
    .replace(/\./g, "");
}

/** "15 nov" — kort, zonder weekdag. */
export function formatDayMonth(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", timeZone: "UTC" })
    .format(new Date(Date.UTC(y, m - 1, d)))
    .replace(/\./g, "");
}

/** Datum n dagen voor/na een kalenderdatum: addDays("2026-12-01", -1) → "2026-11-30". */
export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Tijdstip in Belgische tijd, bv. "12 okt, 18:14". */
export function formatDateTime(isoTimestamp: string): string {
  return new Intl.DateTimeFormat("nl-BE", {
    timeZone: TIME_ZONE,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(isoTimestamp))
    .replace(/\./g, "");
}

/** Tijdstip in Belgische tijd, bv. "19:52". */
export function formatTime(isoTimestamp: string): string {
  return new Intl.DateTimeFormat("nl-BE", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(isoTimestamp));
}
