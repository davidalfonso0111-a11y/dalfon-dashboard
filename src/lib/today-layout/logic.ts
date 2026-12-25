/**
 * Volgorde van de blokken op Vandaag. Het statuspaneel ("draait alles?") staat altijd
 * bovenaan; de blokken eronder zet je zelf in volgorde. Pure functies, getest.
 */

import { canUse, type Access, type Feature } from "@/lib/auth-rules";

export const SECTION_IDS = ["agenda", "mails", "tasks", "news", "payments"] as const;
export type SectionId = (typeof SECTION_IDS)[number];

export const SECTION_LABEL: Record<SectionId, string> = {
  agenda: "Vandaag in je agenda",
  mails: "Dringende mails",
  news: "Nieuws vandaag (USD)",
  tasks: "Taken",
  payments: "Betalingen",
};

export const DEFAULT_ORDER: readonly SectionId[] = SECTION_IDS;
const NEW_ON_TOP: SectionId[] = ["agenda", "mails"];

/**
 * Maakt van wat is opgeslagen altijd een geldige volgorde: onbekende en dubbele waarden
 * verdwijnen, ontbrekende blokken komen er (in standaardvolgorde) achteraan bij.
 */
export function normalizeOrder(saved: unknown): SectionId[] {
  const result: SectionId[] = [];
  if (Array.isArray(saved)) {
    for (const item of saved) {
      if (
        typeof item === "string" &&
        (SECTION_IDS as readonly string[]).includes(item) &&
        !result.includes(item as SectionId)
      ) {
        result.push(item as SectionId);
      }
    }
  }
  for (const id of DEFAULT_ORDER) if (!result.includes(id) && !NEW_ON_TOP.includes(id)) result.push(id);
  // Nieuwere blokken die nog niet in je opgeslagen volgorde staan, komen bovenaan.
  const top = NEW_ON_TOP.filter((id) => !result.includes(id));
  return [...top, ...result];
}

/** Schuift één blok een plaats omhoog of omlaag. Aan de rand gebeurt er niets. */
export function moveSection(order: SectionId[], id: SectionId, direction: "up" | "down"): SectionId[] {
  const next = [...order];
  const from = next.indexOf(id);
  if (from === -1) return next;
  const to = direction === "up" ? from - 1 : from + 1;
  if (to < 0 || to >= next.length) return next;
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Welke ForexFactory-folders je wil zien: rood, oranje, geel en bank holidays. */
export const IMPACT_IDS = ["high", "medium", "low", "holiday"] as const;
export type ImpactId = (typeof IMPACT_IDS)[number];

export const IMPACT_LABEL: Record<ImpactId, string> = {
  high: "Rood (hoog)",
  medium: "Oranje (midden)",
  low: "Geel (laag)",
  holiday: "Bank holiday",
};

/** Altijd een geldige, niet-lege keuze: onbekende waarden verdwijnen, leeg of kapot = alles tonen. */
export function normalizeImpacts(saved: unknown): ImpactId[] {
  const result: ImpactId[] = [];
  if (Array.isArray(saved)) {
    for (const item of saved) {
      if (
        typeof item === "string" &&
        (IMPACT_IDS as readonly string[]).includes(item) &&
        !result.includes(item as ImpactId)
      ) {
        result.push(item as ImpactId);
      }
    }
  }
  return result.length > 0 ? IMPACT_IDS.filter((i) => result.includes(i)) : [...IMPACT_IDS];
}

/**
 * Zet één folder aan of uit. De laatste aanstaande folder kan niet uit
 * (anders zou het blok altijd leeg zijn).
 */
export function toggleImpact(current: ImpactId[], id: ImpactId): ImpactId[] {
  if (current.includes(id)) {
    return current.length === 1 ? current : current.filter((i) => i !== id);
  }
  return IMPACT_IDS.filter((i) => i === id || current.includes(i));
}

/** Welke functie een blok op Vandaag nodig heeft. */
export const SECTION_FEATURE: Record<SectionId, Feature | "admin"> = {
  agenda: "admin",
  mails: "admin",
  news: "trading",
  tasks: "tasks",
  payments: "payments",
};

/** Houdt alleen de blokken over die deze gebruiker mag zien. */
export function visibleSections(order: SectionId[], access: Access): SectionId[] {
  return order.filter((id) => {
    const need = SECTION_FEATURE[id];
    return need === "admin" ? access.isAdmin : canUse(access, need);
  });
}

/**
 * Verschuift een blok binnen wat de gebruiker ziet; verborgen blokken blijven op hun plek,
 * zodat een klik nooit "niets doet" omdat een verborgen blok ernaast staat.
 */
export function moveVisibleSection(
  full: SectionId[],
  access: Access,
  id: SectionId,
  direction: "up" | "down",
): SectionId[] {
  const visible = visibleSections(full, access);
  const moved = moveSection(visible, id, direction);
  let i = 0;
  return full.map((slot) => (visible.includes(slot) ? moved[i++] : slot));
}
