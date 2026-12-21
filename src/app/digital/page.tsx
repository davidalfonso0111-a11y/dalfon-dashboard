import type { Metadata, Viewport } from "next";
import { COMPANY, SERVICES } from "@/lib/digital/content";
import { DigitalRoot } from "@/components/digital/DigitalRoot";
import { Navbar } from "@/components/digital/Navbar";
import { Hero } from "@/components/digital/sections/Hero";
import { Services } from "@/components/digital/sections/Services";
import { Process } from "@/components/digital/sections/Process";
import { Projects } from "@/components/digital/sections/Projects";
import { Stack } from "@/components/digital/sections/Stack";
import { Contact } from "@/components/digital/sections/Contact";
import { Footer } from "@/components/digital/sections/Footer";
import { SceneMount } from "@/components/digital/scene/SceneMount";
import { ScrollDirector } from "@/components/digital/scene/ScrollDirector";
import { Intro } from "@/components/digital/intro/Intro";
import { Assistant } from "@/components/digital/assistant/Assistant";
import { INTRO_BOOT_SCRIPT } from "@/lib/digital/introBoot";

const TITLE = "DALFON Digital Technologies · Software op maat in Antwerpen";
const DESCRIPTION =
  "Websites, webshops, mobiele apps, AI-chatbots en automatisering met n8n, op maat gebouwd in Antwerpen. Start een project of praat met DALFON AI.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  robots: { index: true, follow: true },
  openGraph: {
    title: "DALFON Digital Technologies",
    description: DESCRIPTION,
    type: "website",
    locale: "nl_BE",
    siteName: "DALFON Digital Technologies",
  },
  twitter: { card: "summary_large_image", title: "DALFON Digital Technologies", description: DESCRIPTION },
};

export const viewport: Viewport = { themeColor: "#04070d", colorScheme: "dark" };

/** Structured data: lokaal bedrijf in Antwerpen. */
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "DALFON Digital Technologies",
  description: DESCRIPTION,
  email: COMPANY.email,
  address: { "@type": "PostalAddress", addressLocality: COMPANY.city, addressCountry: "BE" },
  geo: { "@type": "GeoCoordinates", latitude: COMPANY.lat, longitude: COMPANY.lon },
  areaServed: "BE",
  knowsAbout: SERVICES.map((s) => s.title),
};

export default function DigitalHome() {
  return (
    <DigitalRoot>
      {/* Moet vóór de navbalk en de hero staan: verbergt die tot de intro ze toont. */}
      <script dangerouslySetInnerHTML={{ __html: INTRO_BOOT_SCRIPT }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }} />
      <a href="#diensten" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[90] focus:rounded-md focus:bg-dd-cyan focus:px-4 focus:py-2 focus:text-dd-bg">
        Naar de inhoud
      </a>
      <SceneMount />
      <Intro />
      <ScrollDirector />
      <Navbar />
      <main className="dd-hexgrid relative">
        <Hero />
        <Services />
        <Process />
        <Projects />
        <Stack />
        <Contact />
      </main>
      <Footer />
      <Assistant />
    </DigitalRoot>
  );
}
