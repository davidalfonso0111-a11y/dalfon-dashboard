import type { ServiceId } from "./types";

/**
 * Talen en adressen van de publieke site. Engels is de standaard en staat op /digital; de andere
 * talen staan op /digital/nl, /digital/fr, /digital/de en /digital/es, met overal dezelfde paginanamen.
 */
export const LANGS = ["en", "nl", "fr", "de", "es"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";

export const SERVICE_IDS = ["web", "app", "chatbot", "automation"] as const satisfies readonly ServiceId[];

const PATHS = {
  home: "",
  services: "/services",
  web: "/services/websites",
  app: "/services/apps",
  chatbot: "/services/chatbots",
  automation: "/services/automation",
  about: "/about",
  contact: "/contact",
  privacy: "/privacy",
} as const;
export type Page = keyof typeof PATHS;
export const PAGES = Object.keys(PATHS) as Page[];

/** Pagina's in het menu, in volgorde. De assistent leidt er ook langs rond. */
export const NAV = ["home", "services", "about", "contact"] as const satisfies readonly Page[];

const BASE = "/digital";

export const isLang = (v: string | null | undefined): v is Lang => (LANGS as readonly string[]).includes(v ?? "");
export const isService = (page: Page): page is ServiceId => (SERVICE_IDS as readonly string[]).includes(page);

export const href = (lang: Lang, page: Page) => BASE + (lang === DEFAULT_LANG ? "" : `/${lang}`) + PATHS[page];

/** Contactpagina met de dienst al ingevuld in het formulier. */
export const contactHref = (lang: Lang, service: ServiceId) => `${href(lang, "contact")}?service=${service}`;

/** Welke taal en pagina horen bij dit adres? "/" is de homepage op het eigen domein. page = null: bestaat niet. */
export function parsePath(path: string): { lang: Lang; page: Page | null } {
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) return { lang: DEFAULT_LANG, page: "home" };
  if (parts[0] !== BASE.slice(1)) return { lang: DEFAULT_LANG, page: null };
  const [first] = parts.slice(1);
  const lang = isLang(first) && first !== DEFAULT_LANG ? first : DEFAULT_LANG;
  const rest = parts.slice(lang === DEFAULT_LANG ? 1 : 2).map((p) => `/${p}`).join("");
  return { lang, page: PAGES.find((p) => PATHS[p] === rest) ?? null };
}

/** Hoort dit menu-item bij de pagina waar je bent? Een dienst hoort bij "services". */
export const isActive = (item: Page, page: Page | null) => item === page || (item === "services" && page !== null && isService(page));

/** Header waarmee de proxy de taal doorgeeft aan <html lang> in de root-layout. */
export const LANG_HEADER = "x-site-lang";
