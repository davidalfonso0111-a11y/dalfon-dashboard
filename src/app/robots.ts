import type { MetadataRoute } from "next";

/** Het dashboard blijft privé; alleen de publieke landingspage mag gevonden worden. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/digital", disallow: "/" } };
}
