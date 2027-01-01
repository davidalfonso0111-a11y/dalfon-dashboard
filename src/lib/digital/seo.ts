import { LANDING_HOSTS } from "../aanvragen/logic";

/** Het vaste adres van de publieke site. Google krijgt altijd dit adres, ook als de pagina via een ander domein geladen is. */
export const SITE_ORIGIN = "https://www.dalfonwork.shop";

const NOINDEX = [{ key: "X-Robots-Tag", value: "noindex, nofollow" }];

/**
 * Alles is verborgen voor zoekmachines, behalve de publieke site: /digital en wat eronder staat, en "/"
 * op het landingsdomein (daar is dat de homepage). Nieuwe pagina's zijn dus vanzelf verborgen.
 */
export const NOINDEX_RULES = [
  { source: "/:path((?!digital(?:/|$)).+)", headers: NOINDEX },
  {
    source: "/",
    missing: [{ type: "host" as const, value: `(?:${LANDING_HOSTS.map((h) => h.replaceAll(".", "\\.")).join("|")})` }],
    headers: NOINDEX,
  },
];
