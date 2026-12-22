import type { Ui } from "./types";
import type { Lang } from "./routes";
import { ui as en } from "./en";
import { ui as nl } from "./nl";
import { ui as fr } from "./fr";
import { ui as de } from "./de";
import { ui as es } from "./es";

/** Teksten voor in de browser, per taal. */
export const UI: Record<Lang, Ui> = { en, nl, fr, de, es };
