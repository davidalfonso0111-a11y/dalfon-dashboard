import type { Viewport } from "next";
import { COMPANY, SERVICES } from "@/lib/digital/content";
import { INTRO_BOOT_SCRIPT } from "@/lib/digital/introBoot";
import { DigitalRoot } from "@/components/digital/DigitalRoot";
import { Navbar } from "@/components/digital/Navbar";
import { Footer } from "@/components/digital/sections/Footer";
import { SceneMount } from "@/components/digital/scene/SceneMount";
import { PageDirector } from "@/components/digital/scene/PageDirector";
import { Intro } from "@/components/digital/intro/Intro";
import { Assistant } from "@/components/digital/assistant/Assistant";
import "@fontsource/orbitron/500.css";
import "@fontsource/orbitron/700.css";
import "@fontsource/orbitron/900.css";
import "@fontsource/rajdhani/500.css";
import "@fontsource/rajdhani/600.css";
import "@fontsource/rajdhani/700.css";
import "./digital.css";

export const viewport: Viewport = { themeColor: "#04070d", colorScheme: "dark" };

/** Structured data: lokaal bedrijf in Antwerpen. */
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "DALFON Digital Technologies",
  description: COMPANY.intro,
  email: COMPANY.email,
  telephone: COMPANY.phone,
  address: { "@type": "PostalAddress", addressLocality: COMPANY.city, addressCountry: "BE" },
  geo: { "@type": "GeoCoordinates", latitude: COMPANY.lat, longitude: COMPANY.lon },
  areaServed: "BE",
  knowsAbout: SERVICES.map((s) => s.title),
};

/**
 * Publieke site van DALFON Digital Technologies: eigen fonts en stijl, los van het dashboard.
 * De 3D-scène, het menu en de assistent staan hier en niet in de pagina's. Zo blijven ze staan bij
 * het wisselen van pagina: de camera vliegt gewoon door naar haar nieuwe plek.
 */
export default function DigitalLayout({ children }: { children: React.ReactNode }) {
  return (
    <DigitalRoot>
      {/* Moet vóór de navbalk en de hero staan: verbergt die tot de intro ze toont. */}
      <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
      <a href="#inhoud" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-md focus:bg-dd-cyan focus:px-4 focus:py-2 focus:text-dd-bg">
        Naar de inhoud
      </a>
      <SceneMount />
      <Intro />
      <Navbar />
      {children}
      <Footer />
      <PageDirector />
      <Assistant />
    </DigitalRoot>
  );
}
