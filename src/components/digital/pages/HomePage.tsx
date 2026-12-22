import { COMPANY } from "@/lib/digital/content";
import { PAGE_TEXT } from "@/lib/digital/i18n/pages";
import { SERVICE_IDS, type Lang } from "@/lib/digital/i18n/routes";
import { UI } from "@/lib/digital/i18n/ui";
import { CallToAction } from "../sections/CallToAction";
import { Hero } from "../sections/Hero";
import { Projects } from "../sections/Projects";
import { Services } from "../sections/Services";

/** Structured data: lokaal bedrijf in Antwerpen. */
const jsonLd = (lang: Lang) => ({
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  name: "DALFON Digital Technologies",
  description: PAGE_TEXT[lang].hero.text,
  email: COMPANY.email,
  telephone: COMPANY.phone,
  address: { "@type": "PostalAddress", addressLocality: COMPANY.city, addressCountry: "BE" },
  geo: { "@type": "GeoCoordinates", latitude: COMPANY.lat, longitude: COMPANY.lon },
  areaServed: "BE",
  knowsAbout: SERVICE_IDS.map((id) => UI[lang].services[id]),
});

export function HomePage({ lang }: { lang: Lang }) {
  return (
    <main id="content" className="dd-page relative">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd(lang)).replace(/</g, "\\u003c") }} />
      <Hero lang={lang} />
      <Services lang={lang} />
      <Projects lang={lang} />
      <CallToAction lang={lang} />
    </main>
  );
}
