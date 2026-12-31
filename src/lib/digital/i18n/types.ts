export type ServiceId = "web" | "app" | "chatbot" | "automation";
type Pair = [title: string, text: string];
type Three<T> = [T, T, T];
type Four<T> = [T, T, T, T];

/** Teksten van het menu, de assistent, het formulier en de intro: alles wat in de browser draait. */
export type Ui = {
  /** Naam van de taal in de taal zelf. */
  name: string;
  /** Voor datum en spraak (BCP 47). */
  locale: string;
  skip: string;
  home: string;
  menu: string;
  menuOpen: string;
  menuClose: string;
  language: string;
  start: string;
  whatsapp: string;
  whatsappText: string;
  nav: { home: string; services: string; about: string; contact: string };
  pages: string;
  services: Record<ServiceId, string>;
  footer: string;
  /** Tekst van de link naar de privacyverklaring. */
  privacy: string;
  settings: { title: string; sound: Pair; voice: Pair; noVoice: string; motion: Pair; quality: Pair };
  hud: { core: string; cell: string; live: string; xw: string; zw: string; armor: string; time: string; frame: string; city: string; location: string; ticker: string[] };
  /** tagline is ook de titel van de homepage. */
  intro: { tagline: string; boot: Four<string>; skip: string; loading: string; loadingScene: string; lines: Three<string> };
  form: {
    title: string;
    name: string;
    email: string;
    company: string;
    /** In de samenvatting, zonder "optioneel". */
    companyShort: string;
    kind: string;
    kindPick: string;
    kinds: { website: string; webshop: string; app: string; chatbot: string; automation: string; other: string };
    budget: string;
    budgets: { lt2500: string; "2500-7500": string; "7500-15000": string; gt15000: string; unknown: string };
    timing: string;
    timings: { asap: string; "1-3m": string; later: string };
    message: string;
    placeholder: string;
    send: string;
    sending: string;
    sent: string;
    thanks: (name: string) => string;
    privacy: string;
    /** Per veld, plus "failed" en "offline". */
    errors: { name: string; email: string; kind: string; message: string; failed: string; offline: string };
  };
  ai: {
    talk: string;
    open: string;
    close: string;
    states: { idle: string; listening: string; thinking: string; speaking: string };
    greetings: { morning: string; afternoon: string; evening: string };
    busy: string;
    sent: string;
    online: string;
    ask: string;
    placeholder: string;
    send: string;
    back: string;
    restart: string;
    toSummary: string;
    free: string;
    offer: string;
    tourEnd: string;
    tour: Four<string>;
    nudges: Record<ServiceId | "services" | "about" | "contact", string>;
    buttons: { yes: string; tell: string; help: string; start: string; no: string; closeBubble: string; next: string; done: string; stop: string };
    summary: { kind: string; type: string; huisstijl: string; platform: string; doelgroep: string; kanaal: string; taak: string; tijdrovend: string; gesprek: string; budget: string; timing: string };
    /** Vertaling van flows.json: per stap de vraag en de knoppen, in dezelfde volgorde. Nederlands staat in flows.json zelf. */
    flow: Record<string, { say: string; options: string[] }>;
  };
};

export type ServiceText = {
  text: string;
  points: Three<string>;
  headline: string;
  lead: string;
  what: [string, string];
  signs: Four<string>;
  gets: [Pair, Pair, Pair, Pair, Pair, Pair];
  example: { title: string; steps: Three<string> };
  faq: Four<Pair>;
  /** Eerste zin in WhatsApp. */
  message: string;
  meta: string;
};

/** Teksten van de pagina's: blijven op de server. */
export type Pages = {
  meta: { home: Pair; services: Pair; about: Pair; contact: Pair; privacy: Pair };
  hero: { badge: string; text: string };
  cards: { title: string; text: string; more: string };
  concepts: { title: string; text: string; items: Three<{ kind: string; title: string; text: string }> };
  process: { title: string; text: string; steps: [Pair, Pair, Pair, Pair, Pair] };
  stack: Pair;
  stackLabel: string;
  cta: { title: string; text: string; call: string };
  about: { title: string; text: string; button: string; heading: string; story: Three<string>; values: Four<Pair>; cta: Pair };
  overview: { title: string; text: string; signs: string; cta: Pair };
  detail: { all: string; ask: string; what: string; signs: string; signsText: string; gets: string; exampleText: string; faq: string; others: string };
  contact: { title: string; text: string; whatsapp: string; call: string; mail: string; from: string };
  /** In body mag [tekst](adres) staan voor een link. */
  privacy: { title: string; text: string; updated: string; contents: string; sections: { title: string; body: string[]; list: Pair[] }[] };
  /** Teksten in de voorbeeldschermen: kort houden, ze staan in een klein vak. */
  screens: { question: string; answer: string; booked: string; when: string; flow: Four<string> };
  services: Record<ServiceId, ServiceText>;
};
