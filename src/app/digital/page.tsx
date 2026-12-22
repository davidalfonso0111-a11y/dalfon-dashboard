import { pageMetadata } from "@/lib/digital/metadata";
import { CallToAction } from "@/components/digital/sections/CallToAction";
import { Hero } from "@/components/digital/sections/Hero";
import { Projects } from "@/components/digital/sections/Projects";
import { Services } from "@/components/digital/sections/Services";

export const metadata = pageMetadata(
  "DALFON Digital Technologies · Software op maat in Antwerpen",
  "Websites, webshops, mobiele apps, AI-chatbots en automatisering met n8n, op maat gebouwd in Antwerpen. Start een project of praat met DALFON AI.",
);

export default function DigitalHome() {
  return (
    <main id="inhoud" className="dd-page relative">
      <Hero />
      <Services />
      <Projects />
      <CallToAction />
    </main>
  );
}
