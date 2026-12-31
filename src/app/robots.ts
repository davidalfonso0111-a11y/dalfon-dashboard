import type { MetadataRoute } from "next";
import { SITE_ORIGIN } from "@/lib/digital/seo";

/**
 * Het dashboard blijft privé; alleen de publieke site mag gevonden worden. "/$" is enkel de voorpagina,
 * en /_next/ zijn de scripts en stijlen die Google nodig heeft om de pagina's te kunnen tonen.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: ["/$", "/digital", "/_next/", "/sitemap.xml"], disallow: "/" },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}
