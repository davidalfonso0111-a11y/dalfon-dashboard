import type { AutoDetails } from "./logic";

/** "45 sec", "5 min 12 sec", "1 u 05 min". */
export function formatDuration(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds) || seconds < 0) return "";
  const s = Math.round(seconds);
  if (s < 60) return `${s} sec`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ${String(s % 60).padStart(2, "0")} sec`;
  const h = Math.floor(m / 60);
  return `${h} u ${String(m % 60).padStart(2, "0")} min`;
}

/** Koers in Belgische notatie, tot 4 decimalen. */
export function formatPrice(price: number | null): string {
  if (price === null || !Number.isFinite(price)) return "";
  return new Intl.NumberFormat("nl-BE", { maximumFractionDigits: 4 }).format(price);
}

export function formatContracts(n: number | null): string {
  if (!n) return "";
  return n === 1 ? "1 contract" : `${n} contracten`;
}

/** Waarschuwingen bij een automatische trade: alleen wat niet volgens je regels was. */
export function autoFlags(auto: AutoDetails): string[] {
  const flags: string[] = [];
  if (auto.in_window === false) flags.push("Buiten je venster");
  if (auto.announced === false) flags.push("Niet vooraf gemeld");
  if (auto.forced_close) flags.push("Gedwongen gesloten");
  return flags;
}
