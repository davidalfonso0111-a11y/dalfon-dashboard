import "server-only";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import {
  DEFAULT_ORDER,
  IMPACT_IDS,
  normalizeImpacts,
  normalizeOrder,
  type ImpactId,
  type SectionId,
} from "./logic";

export type TodaySettings = { order: SectionId[]; impacts: ImpactId[] };

/**
 * Jouw instellingen voor Vandaag: volgorde van de blokken en welke nieuws-folders je ziet.
 * Lukt het lezen niet, dan gelden de standaardwaarden (alles zichtbaar).
 */
export async function loadTodaySettings(): Promise<TodaySettings> {
  const user = await requireUser();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("user_settings")
    .select("today_order, news_impacts")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    console.error("Instellingen van Vandaag laden mislukt", { code: error.code });
    return { order: [...DEFAULT_ORDER], impacts: [...IMPACT_IDS] };
  }
  return {
    order: normalizeOrder(data?.today_order),
    impacts: normalizeImpacts(data?.news_impacts),
  };
}
