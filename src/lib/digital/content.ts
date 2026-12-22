/** Vaste gegevens van DALFON, in elke taal hetzelfde. De teksten staan per taal in i18n/. */

export const COMPANY = {
  city: "Antwerpen",
  email: "dalfondigital@gmail.com",
  /** Telefoon en WhatsApp zijn hetzelfde nummer. */
  phone: "+32 456 89 39 59",
  phoneHref: "tel:+32456893959",
  whatsapp: "https://wa.me/32456893959",
  /** Antwerpen, voor de HUD en de wereldbol. */
  lat: 51.2194,
  lon: 4.4025,
};

/** WhatsApp-link met een eerste zin die al klaarstaat. */
export const whatsappLink = (text: string) => `${COMPANY.whatsapp}?text=${encodeURIComponent(text)}`;

export const STACK = [
  "Next.js",
  "React",
  "TypeScript",
  "Tailwind CSS",
  "Three.js",
  "Node.js",
  "Supabase",
  "PostgreSQL",
  "n8n",
  "Vercel",
  "React Native",
  "OpenAI API",
];
