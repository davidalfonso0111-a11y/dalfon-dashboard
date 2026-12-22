"use client";

import { usePathname } from "next/navigation";
import { parsePath } from "./routes";
import { UI } from "./ui";

/** Taal, pagina en teksten van waar de bezoeker nu is. Het adres bepaalt de taal. */
export function useSite() {
  const { lang, page } = parsePath(usePathname());
  return { lang, page, ui: UI[lang] };
}
