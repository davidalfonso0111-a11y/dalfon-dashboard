import type { NextConfig } from "next";
import { NOINDEX_RULES } from "./src/lib/digital/seo";

const isProd = process.env.NODE_ENV === "production";

// Supabase-project-URL (bv. https://abcd.supabase.co). Nodig voor afbeeldingen
// uit Supabase Storage in latere fases.
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();

const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js gebruikt inline scripts voor hydration; 'unsafe-eval' alleen in dev.
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  // Schermafbeeldingen van je eigen sites in het portfolio (WordPress mShots).
  `img-src 'self' data: blob: https://s0.wp.com ${supabaseOrigin}`.trim(),
  "font-src 'self'",
  `connect-src 'self' ${supabaseOrigin}`.trim(),
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  // Bewust uitgeschakeld: alles in deze app is privé en per verzoek dynamisch.
  // Zo kan er nooit per ongeluk persoonlijke data in een gedeelde cache belanden.
  cacheComponents: false,
  poweredByHeader: false,
  // Afbeeldingen bij trades worden in de browser verkleind en via een actie verstuurd.
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
    // Een pagina die je net bekeek, staat bij terugklikken meteen weer op het scherm.
    // Live verversen en elke wijziging halen nog altijd nieuwe gegevens op.
    staleTimes: { dynamic: 30, static: 180 },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  /** Oude Nederlandse adressen van de publieke site, en /digital/en (Engels staat op /digital zelf). */
  async redirects() {
    return [
      { source: "/digital/diensten", destination: "/digital/nl/services", permanent: false },
      { source: "/digital/diensten/automatisering", destination: "/digital/nl/services/automation", permanent: false },
      { source: "/digital/diensten/:slug", destination: "/digital/nl/services/:slug", permanent: false },
      { source: "/digital/over-ons", destination: "/digital/nl/about", permanent: false },
      { source: "/digital/en/:path*", destination: "/digital/:path*", permanent: false },
    ];
  },
  async headers() {
    // Privé-app: zoekmachines mogen alleen de publieke site tonen.
    return [{ source: "/:path*", headers: securityHeaders }, ...NOINDEX_RULES];
  },
};

export default nextConfig;
