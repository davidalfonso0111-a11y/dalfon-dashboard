import { pageMetadata } from "@/lib/digital/metadata";
import { Contact } from "@/components/digital/sections/Contact";

export const metadata = pageMetadata(
  "Contact · DALFON Digital Technologies",
  "Start een project met DALFON in Antwerpen. Vul het formulier in, stuur een WhatsApp, bel of mail ons. Vrijblijvend.",
);

export default function ContactPage() {
  return (
    <main id="inhoud" className="dd-page relative">
      <Contact />
    </main>
  );
}
