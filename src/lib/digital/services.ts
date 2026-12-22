import type { Service } from "./content";

/**
 * De uitgebreide uitleg per dienst, voor /digital/diensten/[slug]. Geschreven voor wie niets van
 * techniek weet. Geen verzonnen klanten, prijzen of termijnen.
 */

export type ServiceDetail = {
  id: Service["id"];
  slug: string;
  /** Grote kop en inleiding bovenaan de pagina. */
  headline: string;
  lead: string;
  what: { title: string; text: string[] };
  /** Situaties waarin iemand zich kan herkennen. */
  signs: string[];
  gets: { title: string; text: string }[];
  example: { title: string; steps: string[] };
  faq: { q: string; a: string }[];
  metaDescription: string;
};

const PRICE =
  "Dat hangt af van wat je nodig hebt. Na een kort gesprek krijg je een voorstel met de aanpak, de planning en de prijs. Pas daarna beslis je.";

export const SERVICE_DETAILS: ServiceDetail[] = [
  {
    id: "web",
    slug: "websites",
    headline: "Websites en webshops die voor je werken",
    lead: "Een plek online waar mensen meteen snappen wat je doet, je vertrouwen en contact opnemen of bestellen.",
    what: {
      title: "Wat is het precies?",
      text: [
        "Je website is vaak het eerste wat een klant van je ziet. Wij ontwerpen en bouwen die van nul, in jouw stijl. Dus geen standaardsjabloon waar honderd andere bedrijven ook mee werken.",
        "Een bedrijfssite vertelt wie je bent en wat je aanbiedt, en zorgt dat mensen je bereiken. Een webshop gaat een stap verder: daar kiezen klanten een product, rekenen ze af en krijg jij de bestelling binnen.",
      ],
    },
    signs: [
      "Je hebt nog geen website en klanten vragen ernaar.",
      "Je site is oud, traag of onleesbaar op een gsm.",
      "Je krijgt bezoekers, maar bijna niemand neemt contact op.",
      "Je verkoopt via berichtjes of in je winkel en wil ook online verkopen.",
    ],
    gets: [
      { title: "Een ontwerp in jouw stijl", text: "Met je logo, je kleuren en je foto's. Heb je nog geen huisstijl, dan helpen we je kiezen." },
      { title: "Goed op elk scherm", text: "Je site klopt op gsm, tablet en computer." },
      { title: "Snel geladen", text: "Bezoekers haken af als een pagina traag is. We bouwen licht en testen op snelheid." },
      { title: "Vindbaar in Google", text: "Duidelijke titels, teksten en een technische opbouw die zoekmachines begrijpen." },
      { title: "Contact of betaling ingebouwd", text: "Een formulier, een WhatsApp-knop of een winkelmandje met online betalen." },
      { title: "Hulp na de lancering", text: "We zetten alles online en blijven bereikbaar voor aanpassingen." },
    ],
    example: {
      title: "Stel: je hebt een kapsalon",
      steps: [
        "Iemand zoekt op de gsm naar een kapper in de buurt en komt op je site.",
        "Diensten, prijzen en foto's staan duidelijk op één plek.",
        "Met één tik boekt die persoon een afspraak of stuurt een WhatsApp-bericht.",
      ],
    },
    faq: [
      { q: "Wat kost een website of webshop?", a: PRICE },
      { q: "Kan ik zelf teksten en foto's aanpassen?", a: "Ja, als je dat wil bouwen we een eenvoudig beheer in. Doe je het liever niet zelf, dan passen wij het voor je aan." },
      { q: "Ik heb al een website. Kunnen jullie die vernieuwen?", a: "Ja. We bekijken wat goed werkt en behouden dat. De rest bouwen we opnieuw." },
      { q: "Wat moet ik zelf aanleveren?", a: "Een logo, foto's en een idee van wat je wil vertellen zijn een goed begin. Heb je dat niet, dan zoeken we samen een oplossing." },
    ],
    metaDescription: "Bedrijfssites, landingspagina's en webshops op maat uit Antwerpen: snel, duidelijk en goed op elk scherm. Lees wat je krijgt en hoe het werkt.",
  },
  {
    id: "app",
    slug: "apps",
    headline: "Apps voor je klanten of je eigen team",
    lead: "Een app op de gsm of in de browser die precies doet wat jouw bedrijf nodig heeft.",
    what: {
      title: "Wat is het precies?",
      text: [
        "Een mobiele app installeer je op je telefoon, zoals je bank-app. Een web-app werkt net zo, maar dan in de browser. Je opent een link, logt in en gaat aan de slag, zonder iets te installeren.",
        "Zo'n app onthoudt gegevens, stuurt meldingen en geeft elke gebruiker een eigen account. Daarmee vervang je losse Excel-bestanden, papieren lijstjes en eindeloze berichten in een groepschat.",
      ],
    },
    signs: [
      "Je team werkt met Excel, papier of een WhatsApp-groep en verliest het overzicht.",
      "Klanten bellen steeds om te vragen hoe het met hun bestelling of dossier staat.",
      "Je hebt een idee voor een app en weet niet waar je moet beginnen.",
      "De software die je nu gebruikt past net niet bij hoe jij werkt.",
    ],
    gets: [
      { title: "Een plan dat je begrijpt", text: "We tekenen eerst de schermen uit, zodat je ziet wat je krijgt voordat we bouwen." },
      { title: "iPhone, Android of browser", text: "We raden aan wat bij je gebruikers past. Soms is een web-app genoeg." },
      { title: "Veilig inloggen", text: "Elke gebruiker ziet alleen wat voor hem of haar bedoeld is." },
      { title: "Meldingen op het juiste moment", text: "Een nieuwe afspraak, een wijziging of een herinnering, meteen op het scherm." },
      { title: "Koppeling met je systemen", text: "Bijvoorbeeld met je agenda, boekhouding of klantenlijst." },
      { title: "Klaar om te groeien", text: "Je start met het belangrijkste. Nieuwe functies komen er later bij." },
    ],
    example: {
      title: "Stel: je hebt een klusbedrijf",
      steps: [
        "Je plant een klus in en de juiste collega krijgt een melding.",
        "Ter plaatse vinkt die collega taken af en voegt foto's toe.",
        "Jij ziet op kantoor wat klaar is en wat nog moet, zonder één telefoontje.",
      ],
    },
    faq: [
      { q: "Wat kost een app?", a: PRICE },
      { q: "Heb ik een mobiele app nodig of een web-app?", a: "Dat hangt af van je gebruikers. Een web-app is vaak eenvoudiger om mee te starten. Een mobiele app is handig als mensen hem elke dag gebruiken of als je de camera of meldingen nodig hebt. We zoeken het samen uit." },
      { q: "Komt mijn app in de App Store en Google Play?", a: "Dat kan. We helpen je met de accounts en het indienen. Apple en Google beslissen zelf over de goedkeuring en vragen kosten voor een ontwikkelaarsaccount." },
      { q: "Kan ik klein beginnen?", a: "Ja, dat raden we zelfs aan. Met een eerste versie ontdek je snel wat gebruikers echt nodig hebben." },
    ],
    metaDescription: "Mobiele apps en web-apps op maat uit Antwerpen, voor je klanten of je team. Lees in gewone taal wat het is, wat je krijgt en hoe het werkt.",
  },
  {
    id: "chatbot",
    slug: "chatbots",
    headline: "Een chatbot die je klanten helpt",
    lead: "Een digitale medewerker met AI. Die beantwoordt vragen en plant afspraken, ook als jij slaapt.",
    what: {
      title: "Wat is het precies?",
      text: [
        "Een AI-chatbot is een chatvenster dat gewone zinnen begrijpt en in gewone zinnen antwoordt. Je klant typt een vraag zoals tegen een mens en krijgt meteen antwoord.",
        "We geven de chatbot de informatie van jouw bedrijf mee: je diensten, je openingsuren en je veelgestelde vragen. Weet hij iets niet zeker, dan stuurt hij de klant door naar jou.",
      ],
    },
    signs: [
      "Je beantwoordt elke dag dezelfde vragen.",
      "Berichten komen 's avonds en in het weekend binnen, en dan ben je dicht.",
      "Je mist klanten omdat je niet snel genoeg kan antwoorden.",
      "Afspraken maken kost je veel heen-en-weer.",
    ],
    gets: [
      { title: "Op de plek van je klanten", text: "Op je website, in WhatsApp of in Telegram." },
      { title: "Kennis van jouw bedrijf", text: "De antwoorden zijn gebaseerd op jouw informatie, in jouw toon." },
      { title: "Afspraken in je agenda", text: "De chatbot stelt vrije momenten voor en zet de afspraak vast." },
      { title: "Nieuwe klanten verzameld", text: "Naam, vraag en contactgegevens komen netjes bij jou binnen." },
      { title: "Doorschakelen naar een mens", text: "Bij een moeilijke vraag neem jij of je team het over." },
      { title: "Bijsturen na de start", text: "We bekijken welke vragen misgaan en verbeteren de antwoorden." },
    ],
    example: {
      title: "Stel: je hebt een restaurant",
      steps: [
        "Om 23 uur vraagt iemand of er zaterdag nog plaats is voor zes personen.",
        "De chatbot kijkt in de agenda en stelt twee vrije tijden voor.",
        "De gast kiest er een. 's Ochtends staat de reservatie gewoon klaar.",
      ],
    },
    faq: [
      { q: "Wat kost een chatbot?", a: `${PRICE} Voor het gebruik van AI en WhatsApp kunnen maandelijkse kosten komen. Die staan ook in je voorstel.` },
      { q: "Kan de chatbot fouten maken?", a: "Ja, AI kan zich vergissen. Daarom beperken we waarover hij mag praten, testen we met echte vragen en laten we hem bij twijfel doorverwijzen naar een mens." },
      { q: "Merken klanten dat het geen mens is?", a: "We zeggen dat er eerlijk bij. Klanten vinden een snel antwoord prettig, zolang ze ook een mens kunnen bereiken." },
      { q: "In welke talen werkt het?", a: "In de talen die jij nodig hebt, bijvoorbeeld Nederlands, Frans en Engels." },
    ],
    metaDescription: "AI-chatbots op maat voor je website, WhatsApp of Telegram. Ze beantwoorden vragen, plannen afspraken en verzamelen klanten. Lees hoe het werkt.",
  },
  {
    id: "automation",
    slug: "automatisering",
    headline: "Werk dat vanzelf gebeurt",
    lead: "Taken die je nu elke dag met de hand doet, laten we automatisch lopen. Zo hou jij tijd over.",
    what: {
      title: "Wat is het precies?",
      text: [
        "In elk bedrijf zit werk dat steeds hetzelfde is: gegevens overtypen, facturen versturen, herinneringen mailen, een rapport maken. Een computer kan dat overnemen, stap voor stap en zonder iets te vergeten.",
        "We koppelen de programma's die je al gebruikt met n8n, een tool voor automatisering. Gebeurt er iets in het ene programma, dan volgt de rest vanzelf in het andere.",
      ],
    },
    signs: [
      "Je typt dezelfde gegevens over van het ene programma naar het andere.",
      "Facturen of herinneringen blijven liggen omdat je er niet aan toekomt.",
      "Je maakt elke week met de hand hetzelfde overzicht.",
      "Er gaat iets mis zodra één persoon in het team ziek is.",
    ],
    gets: [
      { title: "Een kijk op je dagelijkse werk", text: "We zoeken samen welke taken de meeste tijd kosten en beginnen daar." },
      { title: "Programma's die samenwerken", text: "Bijvoorbeeld je mail, agenda, boekhouding, formulieren en spreadsheets." },
      { title: "Automatische mails en rapporten", text: "Bevestigingen, herinneringen en overzichten gaan op tijd de deur uit." },
      { title: "AI waar het helpt", text: "Bijvoorbeeld om mails te sorteren of gegevens uit een document te halen." },
      { title: "Een seintje als er iets misgaat", text: "Loopt een stap vast, dan krijg je een melding en weet je waar." },
      { title: "Jij houdt de controle", text: "Belangrijke stappen, zoals een betaling, kan je eerst zelf goedkeuren." },
    ],
    example: {
      title: "Stel: je krijgt aanvragen via je website",
      steps: [
        "Iemand vult je formulier in en krijgt meteen een bevestiging.",
        "De gegevens komen in je klantenlijst en jij krijgt een bericht op je gsm.",
        "Heb je na twee dagen niet geantwoord, dan krijg je een herinnering.",
      ],
    },
    faq: [
      { q: "Wat kost automatisering?", a: PRICE },
      { q: "Moet ik andere programma's gaan gebruiken?", a: "Meestal niet. We werken zoveel mogelijk met wat je al hebt. Kan een programma niet gekoppeld worden, dan zeggen we dat vooraf." },
      { q: "Wat is n8n?", a: "Een programma waarin je stappen aan elkaar koppelt, zoals een stroomschema dat zichzelf uitvoert. Jij hoeft het niet te leren, wij zetten het op." },
      { q: "Zijn mijn gegevens veilig?", a: "Een koppeling krijgt alleen toegang tot wat ze nodig heeft. We leggen vooraf uit welke gegevens waarheen gaan." },
    ],
    metaDescription: "Automatisering op maat met n8n: mails, facturen, rapporten en koppelingen tussen je programma's lopen vanzelf. Lees in gewone taal hoe het werkt.",
  },
];

export const detailBySlug = (slug: string) => SERVICE_DETAILS.find((d) => d.slug === slug);
export const detailById = (id: Service["id"]) => SERVICE_DETAILS.find((d) => d.id === id)!;
export const serviceHref = (id: Service["id"]) => `/digital/diensten/${detailById(id).slug}`;
