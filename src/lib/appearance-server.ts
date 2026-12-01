import "server-only";
import { cookies } from "next/headers";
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
  type Appearance,
} from "./appearance";

/** Leest de uiterlijk-keuzes van dit toestel. Onbekende of kapotte waarden vallen terug op de standaard. */
export async function readAppearance(): Promise<Appearance> {
  const store = await cookies();
  const customAccent = parseHexColor(store.get(CUSTOM_ACCENT_COOKIE)?.value);
  const accent = parseAccent(store.get(ACCENT_COOKIE)?.value);
  return {
    theme: parseTheme(store.get(THEME_COOKIE)?.value),
    // "Eigen kleur" zonder geldige kleur valt terug op de standaard.
    accent: accent === "custom" && !customAccent ? "iris" : accent,
    customAccent,
    background: parseBackground(store.get(BACKGROUND_COOKIE)?.value),
    textTone: parseTextTone(store.get(TEXT_COOKIE)?.value),
  };
}
