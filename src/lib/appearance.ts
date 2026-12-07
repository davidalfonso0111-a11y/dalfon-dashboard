/**
 * Uiterlijk: thema (donker/licht) en accentkleur. Pure keuzes, geen geheimen.
 * Ze staan per toestel in een cookie, zodat de pagina meteen in de goede kleuren verschijnt.
 */

export const THEMES = ["dark", "light"] as const;
export type Theme = (typeof THEMES)[number];
export const DEFAULT_THEME: Theme = "dark";

export const THEME_LABEL: Record<Theme, string> = { dark: "Donker", light: "Licht" };

/** Kleur van de browserbalk op gsm, passend bij de achtergrond van het thema. */
export const THEME_COLOR: Record<Theme, string> = { dark: "#07090f", light: "#f7f8fa" };

export const ACCENTS = [
  { id: "dalfon", label: "Dalfon blauw" },
  { id: "iris", label: "Iris" },
  { id: "blue", label: "Blauw" },
  { id: "teal", label: "Turkoois" },
  { id: "orange", label: "Oranje" },
  { id: "pink", label: "Roze" },
  { id: "violet", label: "Paars" },
] as const;
export type AccentId = (typeof ACCENTS)[number]["id"];
export const DEFAULT_ACCENT: AccentId = "dalfon";

export const THEME_COOKIE = "ab-theme";
export const ACCENT_COOKIE = "ab-accent";
export const BACKGROUND_COOKIE = "ab-bg";
export const TEXT_COOKIE = "ab-text";
export const CUSTOM_ACCENT_COOKIE = "ab-accent-custom";

export function parseTheme(value: string | null | undefined): Theme {
  return (THEMES as readonly string[]).includes(value ?? "") ? (value as Theme) : DEFAULT_THEME;
}

/** Een vaste accentkleur, of "custom" (je eigen kleur uit de kleurkiezer). */
export type AccentChoice = AccentId | "custom";

export function parseAccent(value: string | null | undefined): AccentChoice {
  if (value === "custom") return "custom";
  return ACCENTS.some((a) => a.id === value) ? (value as AccentId) : DEFAULT_ACCENT;
}

/* ---------- Achtergrond en tekst ---------- */

type Surface = { ink: string; panel: string; raised: string; line: string; lineStrong: string };
type Ink = { text: string; muted: string; faint: string };

/** Achtergrondpaletten. "dalfon" is de standaard (staat in globals.css), de rest zet de app als CSS-variabelen. */
export const BACKGROUNDS = [
  {
    id: "dalfon",
    label: "Dalfon nacht",
    dark: { ink: "#07090f", panel: "#131826", raised: "#1a2030", line: "#212633", lineStrong: "#2d313e" },
    light: { ink: "#f7f8fa", panel: "#ffffff", raised: "#f1f3f6", line: "#e5e7eb", lineStrong: "#d1d5db" },
  },
  {
    id: "night",
    label: "Nachtblauw",
    dark: { ink: "#131826", panel: "#1a2133", raised: "#222b40", line: "#2c3650", lineStrong: "#3a4664" },
    light: { ink: "#f3f5fa", panel: "#ffffff", raised: "#e8ecf5", line: "#d3d9e8", lineStrong: "#b5bfd6" },
  },
  {
    id: "graphite",
    label: "Grafiet",
    dark: { ink: "#151517", panel: "#1e1e21", raised: "#29292d", line: "#35353b", lineStrong: "#46464e" },
    light: { ink: "#f4f4f5", panel: "#ffffff", raised: "#e9e9ec", line: "#d6d6db", lineStrong: "#b8b8c1" },
  },
  {
    id: "black",
    label: "Zwart / wit",
    dark: { ink: "#000000", panel: "#0e0e11", raised: "#19191e", line: "#27272e", lineStrong: "#3a3a43" },
    light: { ink: "#ffffff", panel: "#f7f8fa", raised: "#eceef2", line: "#d9dce3", lineStrong: "#b9bec9" },
  },
  {
    id: "forest",
    label: "Bos",
    dark: { ink: "#0f1a16", panel: "#15241e", raised: "#1d3029", line: "#284038", lineStrong: "#355247" },
    light: { ink: "#f1f6f3", panel: "#ffffff", raised: "#e3eee8", line: "#cfe0d7", lineStrong: "#afc8bb" },
  },
  {
    id: "plum",
    label: "Aubergine",
    dark: { ink: "#1a1320", panel: "#22192b", raised: "#2c2238", line: "#3a2d4a", lineStrong: "#4b3b5f" },
    light: { ink: "#f6f2f9", panel: "#ffffff", raised: "#ece4f3", line: "#ddd0e9", lineStrong: "#c3b1d6" },
  },
  {
    id: "sand",
    label: "Zand",
    dark: { ink: "#1c1814", panel: "#25201a", raised: "#2f2921", line: "#3d352b", lineStrong: "#4e4438" },
    light: { ink: "#f7f3ec", panel: "#fffdf9", raised: "#efe8dc", line: "#e0d6c6", lineStrong: "#c8baa4" },
  },
] as const satisfies readonly { id: string; label: string; dark: Surface; light: Surface }[];
export type BackgroundId = (typeof BACKGROUNDS)[number]["id"];
export const DEFAULT_BACKGROUND: BackgroundId = "dalfon";

/** Tekstkleuren. "standard" is de standaard uit globals.css. */
export const TEXT_TONES = [
  {
    id: "standard",
    label: "Standaard",
    dark: { text: "#f1f5f9", muted: "#94a3b8", faint: "#8391a7" },
    light: { text: "#0b1220", muted: "#556274", faint: "#5f6b7d" },
  },
  {
    id: "bright",
    label: "Hoog contrast",
    dark: { text: "#ffffff", muted: "#b9c0d2", faint: "#a0a8bd" },
    light: { text: "#000000", muted: "#353d52", faint: "#474f66" },
  },
  {
    id: "soft",
    label: "Zacht",
    dark: { text: "#cfd4e0", muted: "#939bb1", faint: "#8890a6" },
    light: { text: "#2a3044", muted: "#525d78", faint: "#5f6a85" },
  },
  {
    id: "warm",
    label: "Warm",
    dark: { text: "#f2eadc", muted: "#aea391", faint: "#9d9281" },
    light: { text: "#2b2117", muted: "#605344", faint: "#6c5f50" },
  },
] as const satisfies readonly { id: string; label: string; dark: Ink; light: Ink }[];
export type TextToneId = (typeof TEXT_TONES)[number]["id"];
export const DEFAULT_TEXT_TONE: TextToneId = "standard";

export function parseBackground(value: string | null | undefined): BackgroundId {
  return BACKGROUNDS.some((b) => b.id === value) ? (value as BackgroundId) : DEFAULT_BACKGROUND;
}

export function parseTextTone(value: string | null | undefined): TextToneId {
  return TEXT_TONES.some((t) => t.id === value) ? (value as TextToneId) : DEFAULT_TEXT_TONE;
}

/** Alleen een echte hexkleur zoals #3a7bd5. Al de rest = geen eigen kleur. */
export function parseHexColor(value: string | null | undefined): string | null {
  const v = (value ?? "").trim().toLowerCase();
  return /^#[0-9a-f]{6}$/.test(v) ? v : null;
}

/* ---------- Contrast (WCAG) ---------- */

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Tekstkleur op een knop in je eigen accentkleur: zwart of wit, wat het best leesbaar is. */
export function inkOn(hex: string): string {
  return contrastRatio(hex, "#000000") >= contrastRatio(hex, "#ffffff") ? "#000000" : "#ffffff";
}

export function backgroundPalette(id: BackgroundId, theme: Theme) {
  return (BACKGROUNDS.find((b) => b.id === id) ?? BACKGROUNDS[0])[theme];
}

export function textPalette(id: TextToneId, theme: Theme) {
  return (TEXT_TONES.find((t) => t.id === id) ?? TEXT_TONES[0])[theme];
}

export type Appearance = {
  theme: Theme;
  accent: AccentChoice;
  customAccent: string | null;
  background: BackgroundId;
  textTone: TextToneId;
};

/**
 * De CSS-variabelen die de app op <html> zet voor jouw keuzes. Standaardkeuzes geven niets terug,
 * zodat globals.css gewoon geldt. Alle waarden komen uit vaste lijsten of een gecontroleerde hexkleur.
 */
export function appearanceStyle(a: Appearance): Record<string, string> {
  const style: Record<string, string> = {};
  if (a.background !== DEFAULT_BACKGROUND) {
    const p = backgroundPalette(a.background, a.theme);
    style["--color-ink"] = p.ink;
    style["--color-panel"] = p.panel;
    style["--color-raised"] = p.raised;
    style["--color-line"] = p.line;
    style["--color-line-strong"] = p.lineStrong;
  }
  if (a.textTone !== DEFAULT_TEXT_TONE) {
    const t = textPalette(a.textTone, a.theme);
    style["--color-text"] = t.text;
    style["--color-muted"] = t.muted;
    style["--color-faint"] = t.faint;
  }
  if (a.accent === "custom" && a.customAccent) {
    const hex = a.customAccent;
    const ink = inkOn(hex);
    style["--color-accent"] = hex;
    style["--color-accent-ink"] = ink;
    style["--color-accent-hover"] = `color-mix(in srgb, ${hex} 85%, ${ink === "#ffffff" ? "#000000" : "#ffffff"})`;
  }
  return style;
}

/** Kleur van de browserbalk op gsm: de achtergrond die je gekozen hebt. */
export function themeColorFor(a: Pick<Appearance, "theme" | "background">): string {
  return backgroundPalette(a.background, a.theme).ink;
}

export function otherTheme(theme: Theme): Theme {
  return theme === "dark" ? "light" : "dark";
}
