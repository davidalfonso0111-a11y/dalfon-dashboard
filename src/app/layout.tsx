import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter/index.css";
import "@fontsource-variable/red-hat-display/index.css";
import "@fontsource-variable/space-grotesk/index.css";
import "@fontsource-variable/jetbrains-mono/index.css";
import "./globals.css";
import { headers } from "next/headers";
import { isLang, LANG_HEADER } from "@/lib/digital/i18n/routes";
import { appearanceStyle, themeColorFor } from "@/lib/appearance";
import { readAppearance } from "@/lib/appearance-server";

export const metadata: Metadata = {
  title: { default: "DALFON", template: "%s · DALFON" },
  description: "Privé overzicht",
  robots: { index: false, follow: false },
};

export async function generateViewport(): Promise<Viewport> {
  const appearance = await readAppearance();
  return {
    themeColor: themeColorFor(appearance),
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
  };
}

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const appearance = await readAppearance();
  const { theme, accent } = appearance;
  // Alleen op de publieke site gezet (zie proxy.ts); het dashboard is altijd Nederlands.
  const siteLang = (await headers()).get(LANG_HEADER);
  return (
    <html
      lang={isLang(siteLang) ? siteLang : "nl-BE"}
      data-theme={theme}
      data-accent={accent}
      style={appearanceStyle(appearance) as React.CSSProperties}
      className="h-full antialiased"
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
