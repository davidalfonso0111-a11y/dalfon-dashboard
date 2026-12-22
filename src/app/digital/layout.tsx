import type { Viewport } from "next";
import { INTRO_BOOT_SCRIPT } from "@/lib/digital/introBoot";
import { DigitalRoot } from "@/components/digital/DigitalRoot";
import { Navbar } from "@/components/digital/Navbar";
import { SkipLink } from "@/components/digital/SkipLink";
import { Footer } from "@/components/digital/sections/Footer";
import { SceneMount } from "@/components/digital/scene/SceneMount";
import { PageDirector } from "@/components/digital/scene/PageDirector";
import { Intro } from "@/components/digital/intro/Intro";
import { LocalAssistant } from "@/components/digital/assistant/Assistant";
import "@fontsource/orbitron/500.css";
import "@fontsource/orbitron/700.css";
import "@fontsource/orbitron/900.css";
import "@fontsource/rajdhani/500.css";
import "@fontsource/rajdhani/600.css";
import "@fontsource/rajdhani/700.css";
import "./digital.css";

export const viewport: Viewport = { themeColor: "#04070d", colorScheme: "dark" };

/**
 * Publieke site van DALFON Digital Technologies: eigen fonts en stijl, los van het dashboard.
 * De 3D-scène, het menu en de assistent staan hier en niet in de pagina's. Zo blijven ze staan bij
 * het wisselen van pagina of taal: de camera vliegt gewoon door naar haar nieuwe plek.
 */
export default function DigitalLayout({ children }: { children: React.ReactNode }) {
  return (
    <DigitalRoot>
      {/* Moet vóór de navbalk en de hero staan: verbergt die tot de intro ze toont. */}
      <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT }} />
      <SkipLink />
      <SceneMount />
      <Intro />
      <Navbar />
      {children}
      <Footer />
      <PageDirector />
      <LocalAssistant />
    </DigitalRoot>
  );
}
