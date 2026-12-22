/** Opmaak van getallen in grafieken. Pure functies (ook bruikbaar in client-componenten). */

export type ValueKind = "eur" | "usd" | "count";

const eur = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "EUR" });
const usd = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "USD", currencyDisplay: "narrowSymbol" });
const num = new Intl.NumberFormat("nl-BE");

/** Waarde voluit: bedragen komen in cent binnen, aantallen als gewoon getal. */
export function formatValue(value: number, kind: ValueKind): string {
  if (kind === "eur") return eur.format(value / 100);
  if (kind === "usd") return usd.format(value / 100);
  return num.format(value);
}

/**
 * Korte waarde voor assen en labels: "€ 1,2K", "15,3K". Zelf opgebouwd (geen Intl "compact"),
 * zodat server en browser exact dezelfde tekst geven.
 */
export function compactNumber(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  const fmt = (n: number, unit: string) => {
    const rounded = Math.round(n * 10) / 10;
    return `${sign}${String(rounded).replace(".", ",")}${unit}`;
  };
  if (abs >= 1_000_000_000) return fmt(abs / 1_000_000_000, "B");
  if (abs >= 1_000_000) return fmt(abs / 1_000_000, "M");
  if (abs >= 1_000) return fmt(abs / 1_000, "K");
  return fmt(abs, "");
}

export function formatShort(value: number, kind: ValueKind): string {
  if (kind === "eur") return `€ ${compactNumber(value / 100)}`;
  if (kind === "usd") return `$ ${compactNumber(value / 100)}`;
  return compactNumber(value);
}

/** Mooie bovengrens voor een as: 1, 2, 2,5 of 5 × 10^n boven de grootste waarde. */
export function niceMax(max: number): number {
  if (max <= 0) return 1;
  const exp = Math.floor(Math.log10(max));
  const base = 10 ** exp;
  for (const step of [1, 2, 2.5, 5, 10]) {
    if (step * base >= max) return step * base;
  }
  return 10 * base;
}


/** Ruimte links voor de aslabels, zodat bedragen voluit (met centen) passen. */
export function asBreedte(ticks: number[], kind: ValueKind): number {
  return Math.max(44, 14 + 6.3 * Math.max(...ticks.map((t) => formatValue(t, kind).length)));
}
