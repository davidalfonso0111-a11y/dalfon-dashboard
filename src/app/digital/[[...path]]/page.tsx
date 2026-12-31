import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { href, isService, LANGS, PAGES, parsePath } from "@/lib/digital/i18n/routes";
import { pageMetadata } from "@/lib/digital/metadata";
import { AboutPage } from "@/components/digital/pages/AboutPage";
import { ContactPage } from "@/components/digital/pages/ContactPage";
import { HomePage } from "@/components/digital/pages/HomePage";
import { PrivacyPage } from "@/components/digital/pages/PrivacyPage";
import { ServicePage } from "@/components/digital/pages/ServicePage";
import { ServicesPage } from "@/components/digital/pages/ServicesPage";

type Props = { params: Promise<{ path?: string[] }> };

export const dynamicParams = false;
export const generateStaticParams = () => LANGS.flatMap((lang) => PAGES.map((page) => ({ path: href(lang, page).split("/").slice(2) })));

const current = async (params: Props["params"]) => parsePath(["/digital", ...((await params).path ?? [])].join("/"));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang, page } = await current(params);
  return page ? pageMetadata(lang, page) : {};
}

/** Alle pagina's van de publieke site, in alle talen. De adressen staan in lib/digital/i18n/routes.ts. */
export default async function DigitalPage({ params }: Props) {
  const { lang, page } = await current(params);
  if (!page) notFound();
  if (isService(page)) return <ServicePage lang={lang} id={page} />;
  if (page === "services") return <ServicesPage lang={lang} />;
  if (page === "about") return <AboutPage lang={lang} />;
  if (page === "contact") return <ContactPage lang={lang} />;
  if (page === "privacy") return <PrivacyPage lang={lang} />;
  return <HomePage lang={lang} />;
}
