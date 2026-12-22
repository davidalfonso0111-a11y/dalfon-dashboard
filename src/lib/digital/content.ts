/**
 * Alle teksten van de DALFON-homepage op één plek. Pas hier aan; de pagina volgt vanzelf.
 * Geen verzonnen klanten, reviews of cijfers: wat nog ingevuld moet worden, staat als [placeholder].
 */

export const COMPANY = {
  name: "DALFON",
  sub: "DIGITAL TECHNOLOGIES",
  city: "Antwerpen",
  country: "België",
  email: "dalfondigital@gmail.com",
  /** Telefoon en WhatsApp zijn hetzelfde nummer. */
  phone: "+32 456 89 39 59",
  phoneHref: "tel:+32456893959",
  whatsapp: "https://wa.me/32456893959",
  /** Antwerpen, voor de HUD en de wereldbol. */
  lat: 51.2194,
  lon: 4.4025,
  tagline: "Wij bouwen de software van morgen.",
  intro:
    "Websites, webshops, mobiele apps, AI-chatbots en automatisering met n8n. Op maat gebouwd in Antwerpen, voor bedrijven die vooruit willen.",
};

export const HOME = "/digital";
export const CONTACT = "/digital/contact";

export const NAV = [
  { href: HOME, label: "Home" },
  { href: "/digital/diensten", label: "Diensten" },
  { href: "/digital/over-ons", label: "Over ons" },
  { href: CONTACT, label: "Contact" },
] as const;

/** Is dit menu-item de pagina waar je bent? Op het eigen domein is "/" de homepage. */
export const isActive = (href: string, path: string) => (href === HOME ? path === HOME || path === "/" : path === href || path.startsWith(`${href}/`));

/** WhatsApp-link met een eerste zin die al klaarstaat. */
export const whatsappLink = (text = "Hallo DALFON, ik heb een vraag over een project.") => `${COMPANY.whatsapp}?text=${encodeURIComponent(text)}`;

export type Service = {
  id: "web" | "app" | "chatbot" | "automation";
  title: string;
  short: string;
  text: string;
  points: string[];
  /** Wat de assistent zegt als je hier lang blijft kijken. */
  nudge: string;
};

export const SERVICES: Service[] = [
  {
    id: "web",
    title: "Websites & webshops",
    short: "WEB",
    text: "Snelle sites en webshops die op elk scherm kloppen, gebouwd om bezoekers klant te maken.",
    points: ["Bedrijfssites en landingspagina's", "Webshops met betalingen", "Redesign van je huidige site"],
    nudge: "Ik zie dat je naar websites kijkt. Wil je weten wat een website of webshop kost?",
  },
  {
    id: "app",
    title: "Apps",
    short: "APP",
    text: "Mobiele apps en web-apps voor je klanten of je eigen team, met login, data en meldingen.",
    points: ["iOS, Android of allebei", "Web-apps en klantportalen", "Koppeling met je bestaande systemen"],
    nudge: "Ik zie dat je naar onze apps kijkt. Wil je weten wat een app kost?",
  },
  {
    id: "chatbot",
    title: "AI-chatbots",
    short: "AI",
    text: "Een assistent die vragen beantwoordt, afspraken plant en leads verzamelt, dag en nacht.",
    points: ["Op je website, WhatsApp of Telegram", "Getraind op jouw informatie", "Doorschakelen naar een mens"],
    nudge: "Je bekijkt de AI-chatbots. Zal ik uitzoeken welke chatbot bij jouw bedrijf past?",
  },
  {
    id: "automation",
    title: "Automatisering",
    short: "N8N",
    text: "Werk dat je elke dag met de hand doet, laten we vanzelf lopen met workflows in n8n.",
    points: ["Administratie en facturatie", "E-mails en rapporten", "Koppelingen tussen je tools"],
    nudge: "Ik zie dat je naar automatisering kijkt. Wat kost jou nu het meeste tijd?",
  },
];

export const PROCESS = [
  { title: "Kennismaking", text: "We bespreken je idee, je doelen en wat er al bestaat. Vrijblijvend." },
  { title: "Ontwerp", text: "Je krijgt een voorstel met aanpak, planning en prijs, en een eerste ontwerp om op te reageren." },
  { title: "Ontwikkeling", text: "We bouwen in korte stappen. Je ziet tussentijdse versies en stuurt bij." },
  { title: "Testen", text: "Alles wordt getest op snelheid, toestellen en fouten voordat het live gaat." },
  { title: "Lancering & support", text: "We zetten het online en blijven beschikbaar voor onderhoud en uitbreidingen." },
];

/** Concepten met een bewegend voorbeeldscherm. Vervang ze door echte projecten zodra je die mag tonen. */
export const PROJECTS = [
  { title: "Webshop die meebeweegt", kind: "Concept: webshop", device: "laptop" as const, text: "Producten filteren, in het mandje en afrekenen, zonder dat de pagina herlaadt." },
  { title: "App voor je team", kind: "Concept: mobiele app", device: "phone" as const, text: "Planning, meldingen en cijfers van de dag, altijd op zak." },
  { title: "Chatbot die afspraken plant", kind: "Concept: AI-chatbot", device: "tablet" as const, text: "Beantwoordt vragen, stelt een moment voor en zet het in de agenda." },
];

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

/** Woorden in de codeticker van de HUD. */
export const TICKER = ["WEBSITES", "WEBSHOPS", "MOBIELE APPS", "AI-CHATBOTS", "AUTOMATISERING", "N8N WORKFLOWS", "API-KOPPELINGEN"];

/** Regels van de opstartreeks. */
export const BOOT_LINES = [
  "DALFON OS — initialiseren…",
  "Neural core… OK",
  "Holografische interface… OK",
  "Beveiliging… OK",
];

/** Over ons: hoe we werken. Alleen dingen die we zelf waarmaken, geen cijfers of namen. */
export const VALUES = [
  { title: "Rechtstreeks contact", text: "Je praat met wie je project bouwt. Er zit niemand tussen die je vraag moet doorgeven." },
  { title: "Gewone taal", text: "We leggen uit wat we doen en waarom, zonder vakwoorden. Snap je iets niet, dan ligt dat aan ons." },
  { title: "Op maat", text: "We beginnen bij jouw bedrijf en jouw probleem, niet bij een sjabloon dat we toevallig hebben liggen." },
  { title: "Eerlijk advies", text: "Is iets niet nodig of kan het eenvoudiger, dan zeggen we dat ook." },
];

/** Korte uitleg per pagina voor de rondleiding van de assistent. */
export const TOUR: { href: string; say: string }[] = [
  { href: HOME, say: "Welkom in het lab. Hier bouwen we software op maat." },
  { href: "/digital/diensten", say: "Dit zijn onze vier diensten: websites, apps, AI-chatbots en automatisering. Elke dienst heeft een eigen pagina met uitleg." },
  { href: "/digital/over-ons", say: "Hier lees je wie we zijn en hoe een project verloopt, van kennismaking tot lancering." },
  { href: CONTACT, say: "En hier bereik je ons: met het formulier, telefonisch, via WhatsApp of per mail." },
];
