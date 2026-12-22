import type { Pages } from "./types";
import type { Lang } from "./routes";
import { pages as en } from "./en";
import { pages as nl } from "./nl";
import { pages as fr } from "./fr";
import { pages as de } from "./de";
import { pages as es } from "./es";

/** Teksten van de pagina's, per taal. Alleen gebruiken in servercomponenten: zo gaan ze niet mee naar de browser. */
export const PAGE_TEXT: Record<Lang, Pages> = { en, nl, fr, de, es };
