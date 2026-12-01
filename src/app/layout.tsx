import type { Metadata, Viewport } from "next";
import "@fontsource-variable/instrument-sans/wdth.css";
import "./globals.css";
import { appearanceStyle, themeColorFor } from "@/lib/appearance";
import { readAppearance } from "@/lib/appearance-server";

export const metadata: Metadata = {
  title: { default: "AB structured", template: "%s · AB structured" },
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
  return (
    <html
      lang="nl-BE"
      data-theme={theme}
      data-accent={accent}
      style={appearanceStyle(appearance) as React.CSSProperties}
      className="h-full antialiased"
    >
      <body className="min-h-full">{children}</body>
    </html>
  );
}
