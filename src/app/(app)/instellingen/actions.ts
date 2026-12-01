"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadTodaySettings } from "@/lib/today-layout/data";
import {
  IMPACT_IDS,
  SECTION_IDS,
  moveVisibleSection,
  toggleImpact,
  type ImpactId,
  type SectionId,
} from "@/lib/today-layout/logic";
import {
  ACCENT_COOKIE,
  BACKGROUND_COOKIE,
  CUSTOM_ACCENT_COOKIE,
  TEXT_COOKIE,
  THEME_COOKIE,
  parseAccent,
  parseBackground,
  parseHexColor,
  parseTextTone,
  parseTheme,
} from "@/lib/appearance";

/**
 * Uiterlijk bewaren op dit toestel (cookie). Geen database, geen geheimen.
 * Elke actie controleert eerst of je ingelogd bent en valideert de keuze.
 */

const ONE_YEAR = 60 * 60 * 24 * 365;

const options = {
  path: "/",
  maxAge: ONE_YEAR,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  httpOnly: true,
};

export async function setTheme(formData: FormData): Promise<void> {
  await requireUser();
  const theme = parseTheme(String(formData.get("theme") ?? ""));
  (await cookies()).set(THEME_COOKIE, theme, options);
  revalidatePath("/", "layout");
}

export async function setAccent(formData: FormData): Promise<void> {
  await requireUser();
  const accent = parseAccent(String(formData.get("accent") ?? ""));
  const store = await cookies();
  // "Eigen kleur" kan alleen als er al een geldige eigen kleur bewaard is.
  if (accent === "custom" && !parseHexColor(store.get(CUSTOM_ACCENT_COOKIE)?.value)) return;
  store.set(ACCENT_COOKIE, accent, options);
  revalidatePath("/", "layout");
}

/** Bewaart je eigen accentkleur (alleen een geldige hexkleur) en zet hem meteen aan. */
export async function setCustomAccent(formData: FormData): Promise<void> {
  await requireUser();
  const hex = parseHexColor(String(formData.get("color") ?? ""));
  if (!hex) return;
  const store = await cookies();
  store.set(CUSTOM_ACCENT_COOKIE, hex, options);
  store.set(ACCENT_COOKIE, "custom", options);
  revalidatePath("/", "layout");
}

export async function setBackground(formData: FormData): Promise<void> {
  await requireUser();
  const background = parseBackground(String(formData.get("background") ?? ""));
  (await cookies()).set(BACKGROUND_COOKIE, background, options);
  revalidatePath("/", "layout");
}

export async function setTextTone(formData: FormData): Promise<void> {
  await requireUser();
  const tone = parseTextTone(String(formData.get("tone") ?? ""));
  (await cookies()).set(TEXT_COOKIE, tone, options);
  revalidatePath("/", "layout");
}

/** Zet achtergrond, tekst en accent terug op de standaard. Het thema (licht/donker) blijft zoals het is. */
export async function resetColors(): Promise<void> {
  await requireUser();
  const store = await cookies();
  // Leegmaken met maxAge 0 (zelfde effect als verwijderen).
  for (const name of [BACKGROUND_COOKIE, TEXT_COOKIE, CUSTOM_ACCENT_COOKIE, ACCENT_COOKIE]) {
    store.set(name, "", { ...options, maxAge: 0 });
  }
  revalidatePath("/", "layout");
}

/** Verschuift één blok op Vandaag een plaats omhoog of omlaag (bewaard in je eigen account). */
export async function moveTodaySection(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  const direction = String(formData.get("direction") ?? "");
  if (!(SECTION_IDS as readonly string[]).includes(id)) return;
  if (direction !== "up" && direction !== "down") return;

  const order = moveVisibleSection((await loadTodaySettings()).order, user, id as SectionId, direction);

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id: user.id, today_order: order }, { onConflict: "user_id" });
  if (error) console.error("Indeling opslaan mislukt", { code: error.code });

  revalidatePath("/");
  revalidatePath("/instellingen");
}

/** Zet een ForexFactory-folder (rood, oranje, geel, bank holiday) aan of uit op Vandaag. */
export async function toggleNewsImpact(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = String(formData.get("id") ?? "");
  if (!(IMPACT_IDS as readonly string[]).includes(id)) return;

  const impacts = toggleImpact((await loadTodaySettings()).impacts, id as ImpactId);

  const supabase = await createClient();
  const { error } = await supabase
    .from("user_settings")
    .upsert({ user_id: user.id, news_impacts: impacts }, { onConflict: "user_id" });
  if (error) console.error("Nieuwsfilter opslaan mislukt", { code: error.code });

  revalidatePath("/");
  revalidatePath("/instellingen");
}
