# Dalfon Dashboard

Privé dashboard van Dalfon Digital Technologies: overzicht, taken, projecten en ideeën, AI Clipper, trading, financiën en n8n op één plek.
Gebouwd met Next.js 16, Supabase en Tailwind. Gehost op Vercel.

**Fase 1:** login, layout, takenlijst en de startpagina *Vandaag*.
**Fase 3a:** projecten en onderdelen zelf beheren, met een online-check per website.
**Fase 3b:** laatste GitHub-commit per project (alleen lezen).
**Fase 4:** betalingen en abonnementen, met een overzicht op Vandaag.
**Fase 5:** n8n-workflows en hun laatste uitvoeringen (alleen lezen).
**Fase 2:** trading-journal met maandkalender.

Sindsdien: AI-postvak en mail, Telegram-assistent, gebruikersbeheer, Tokens, trade-uitkomst TP/SL/BE en eigen kleuren.
**Actuele stand van zaken en open punten: [docs/STATUS.md](docs/STATUS.md).**

---

## Wat je nodig hebt

- Node.js 22 (LTS). Controleer met `node -v`. Niet geïnstalleerd? Download de LTS-versie op nodejs.org.
- Je Supabase-account
- Een GitHub- en Vercel-account

---

## Stap 1: Supabase-project

1. Maak in Supabase een **nieuw project** aan (bv. `dalfon-dashboard`), regio *Frankfurt (eu-central-1)*. Bewaar het databasewachtwoord in je wachtwoordbeheerder.
2. **Database aanmaken**: open **SQL Editor → New query**, plak de volledige inhoud van
   `supabase/migrations/20261012000000_tasks.sql` en klik **Run**.
3. **Registratie uitzetten**: **Authentication → Sign In / Providers** → zet **Allow new users to sign up** uit.
   Laat de provider *Email* aan staan.
4. **Je eigen account maken**: **Authentication → Users → Add user → Create new user**.
   Vul je e-mailadres en een sterk wachtwoord in (minstens 12 tekens) en vink **Auto Confirm User** aan.
5. Klik op je nieuwe gebruiker en kopieer de **UID**. Dat wordt `ALLOWED_USER_ID`.
6. **Sleutels**: **Project Settings → API Keys**. Kopieer de **Project URL** en de **Publishable key** (`sb_publishable_…`).
   ⚠️ Gebruik nooit de *secret* of *service_role* key in deze app.

## Stap 2: Lokaal draaien

```bash
cd dalfon-dashboard
npm install
cp .env.example .env.local
```

Open `.env.local` en vul de vier waarden in. Daarna:

```bash
npm run dev
```

Ga naar http://localhost:3000 en log in met het account uit stap 1.4.

Controles uitvoeren (types, lint en tests):

```bash
npm run check
```

## Stap 3: Naar GitHub

Maak op GitHub een **privé** repo (bv. `dalfon-dashboard`) en push:

```bash
git init
git add .
git commit -m "Dalfon Dashboard"
git branch -M main
git remote add origin https://github.com/<jouw-gebruikersnaam>/dalfon-dashboard.git
git push -u origin main
```

`.env.local` gaat niet mee; dat is de bedoeling.

## Stap 4: Deployen op Vercel

1. Vercel → **Add New → Project** → kies de repo `dalfon-dashboard`.
2. Vul bij **Environment Variables** dezelfde vier variabelen in als in `.env.local`,
   maar met `SITE_URL` = je Vercel-adres (bv. `https://dalfon-dashboard-xyz.vercel.app`).
   Weet je het adres nog niet? Deploy eerst, pas `SITE_URL` daarna aan en klik **Redeploy**.
3. **Deploy**.

## Stap 5: Supabase vertellen waar de app staat

**Authentication → URL Configuration**:

- **Site URL**: je Vercel-adres, bv. `https://dalfon-dashboard-xyz.vercel.app`
- **Redirect URLs**: voeg toe
  - `https://dalfon-dashboard-xyz.vercel.app/auth/callback`
  - `http://localhost:3000/auth/callback`

### Aanbevolen: resetlink die op elk toestel werkt

Standaard werkt de wachtwoord-resetlink alleen in de browser waarin je de reset aanvroeg.
Wil je de link ook op je gsm kunnen openen, pas dan de mailtemplate aan:

**Authentication → Emails → Reset Password**, vervang de link door:

```html
<a href="{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=recovery&next=/wachtwoord-instellen">Nieuw wachtwoord instellen</a>
```

---

## Fase 3a bijwerken: projecten en online-check

Heb je fase 1 al draaiend? Doe dan dit:

1. **Database**: Supabase → SQL Editor → New query. Plak de inhoud van
   `supabase/migrations/20261012010000_projects.sql` en klik **Run**.
2. **Optioneel, je vijf projecten meteen invullen**: plak daarna
   `supabase/seed/startvoorbeeld-projecten.sql` en klik **Run**.
   Het doet niets als je al projecten hebt, en je kunt alles daarna in de app aanpassen.
3. **Code**: kopieer de nieuwe bestanden naar je projectmap, dan:
   ```bash
   git add .
   git commit -m "Fase 3a: projecten en online-check"
   git push
   ```
   Vercel deployt zelf. Er zijn geen nieuwe omgevingsvariabelen nodig.

### Hoe het werkt

- **Projecten** → *Project toevoegen*, daarna open je **Beheren** op de kaart om onderdelen toe te voegen
  (naam, type en https-adres). Je kunt alles hernoemen, verplaatsen en verwijderen.
- Bij elk bezoek aan **Projecten** en **Vandaag** doet de server één GET-verzoek per onderdeel.
  Antwoordt de server, dan is het **Online**. Anders **Offline**, met de reden
  (bv. "Antwoordt met 502", "Geen antwoord (time-out)", "Certificaat verlopen").
- Kon de check zelf niet uitgevoerd worden, dan staat er **Onbekend**. Dat is nooit groen.
- **Types**: bij *n8n* wordt automatisch `/healthz` van dat domein gecontroleerd, niet de inlogpagina.
- **Wat telt als online**: elk antwoord met code 2xx of 3xx, plus 401, 403, 405 en 429 (de server leeft).
  Een **404** telt als offline, want Vercel en Railway geven dat ook bij een verwijderd of gestopt project.
  Antwoordt een API op `/` met 404 terwijl ze draait, vul dan het adres van een pagina in die wel antwoordt (bv. `/health`).
- **Veiligheidsregels voor adressen**: alleen `https://`, alleen domeinnamen (geen IP-adressen of
  interne namen), alleen de standaardpoort, geen wachtwoord in het adres. Redirects worden niet gevolgd.
- De server stuurt nooit sleutels, cookies of gegevens mee. Alleen een leeg GET-verzoek.
- Het laatste resultaat wordt bewaard in je eigen database, zodat je "Laatst online …" ziet.

### Beperkingen

- De check komt vanuit Vercel (Europa/VS), niet vanaf jouw netwerk. Een site die enkel binnen je eigen netwerk bereikbaar is, toont dus offline.
- Bij Projecten toont een n8n-onderdeel alleen of `/healthz` antwoordt. De workflows staan op de pagina **n8n**.
- Deploystatus via GitHub volgt later; nu toont de app alleen de laatste commit.

---

## Fase 3b: laatste GitHub-commit

1. **Database**: Supabase → SQL Editor → plak `supabase/migrations/20261012020000_github_repo.sql` → **Run**.
   Optioneel daarna `supabase/seed/github-repos.sql` om Courier, Lane Chaser en Teker v2 meteen te koppelen.
2. **Token** (alleen lezen): GitHub → Settings → Developer settings → Fine-grained tokens, met enkel je repos en
   *Contents: Read-only*. Zet het in Vercel → Settings → Environment Variables als `GITHUB_TOKEN` (aanvinken als *Sensitive*) en **Redeploy**.
3. In de app: **Projecten → Beheren → GitHub-repo** (bv. `davidalfonso0111-a11y/dalfon-dashboard`, leeg = geen koppeling).

De server doet één GET naar `api.github.com/repos/<repo>/commits?per_page=1` en toont bericht, auteur, tijdstip en link.
Er wordt niets geschreven; het token kan dat ook niet. Tests controleren dat dit het enige GitHub-adres in de code is.

---

## Fase 4: betalingen

1. **Database**: Supabase → SQL Editor → plak `supabase/migrations/20261012030000_payments.sql` → **Run**.
2. Code pushen (geen nieuwe omgevingsvariabelen nodig).

Hoe het werkt:

- **Betalingen** in het menu: naam, bedrag in euro (optioneel), eerstvolgende datum en herhaling (eenmalig, maandelijks, jaarlijks).
- **Afvinken** van een terugkerende betaling schuift de datum door naar dezelfde dag van de volgende maand of het volgende jaar
  (valt een maand korter, dan wordt het de laatste dag; daarna komt de oorspronkelijke dag terug). **Verwijderen** stopt ze.
- Een **eenmalige** betaling blijft na afvinken onder *Betaald* staan en kan teruggezet worden.
- **Vandaag** toont alle betalingen die te laat zijn of binnen 7 dagen vervallen, met een vinkje om ze meteen af te vinken.
- Het is een overzicht: de app betaalt of verstuurt nooit iets.

---

## Fase 5: n8n

Het dashboard leest de status van je workflows bij de alleen-lezen workflow **Dashboard – Workflowstatus (alleen lezen)**
in je eigen n8n (webhook `GET /webhook/dashboard-workflows`). Er is dus geen n8n-sleutel nodig in het dashboard of Vercel.

1. n8n → Settings → **n8n API** → *Create an API key*.
2. Open de workflow **Dashboard – Workflowstatus (alleen lezen)**, open de node *Alle workflows*, maak de credential
   **n8n API (dashboard)** aan met die sleutel en als Base URL `https://<jouw-n8n>/api/v1`. Kies dezelfde credential bij
   *Laatste uitvoeringen*. Zet de workflow aan (**Publish**).
3. Vercel: zonder `N8N_STATUS_URL` gebruikt de app standaard het adres van je VPS
   (`https://n8n.dalfonwork.shop/webhook/dashboard-workflows`). Staat er nog een oud adres
   (zoals `abtest.website/api/workflows`), verwijder die variabele of zet hem op het nieuwe adres, en **Redeploy**.
3b. Meerdere n8n's? Zet meerdere adressen in `N8N_STATUS_URL`, gescheiden door een komma (max. 5). Elk adres is een eigen alleen-lezen status-workflow in die n8n met hetzelfde antwoordformaat. Antwoordt één adres niet, dan zie je de andere gewoon en krijgt die n8n een foutmelding.
4. Optioneel: `N8N_INSTANCES` (bv. `VPS`). Zonder deze variabele worden alle n8n's getoond.

Je ziet per n8n of het antwoordt, hoeveel workflows actief zijn, welke workflows mislukt zijn (bovenaan), de laatste uitvoeringen
en een ingeklapte lijst met niet-actieve workflows. Alles is alleen lezen: één GET, zonder sleutels, zonder redirects.
Het antwoord wordt streng gecontroleerd en ingekort voordat het getoond wordt.

---

## Bot (Telegram + n8n + OpenAI)

Je kunt via n8n een Telegram-bot laten antwoorden op vragen over je eigen gegevens ("wat zijn mijn taken vandaag?", "hoe
ging vorige week met trading en wat schreef ik erbij?"). De app levert daarvoor adressen die **lezen**, en één adres waarmee de bot iets mag klaarzetten in het AI-postvak (zie
verderop):

`GET /api/bot/<onderwerp>` met onderwerp `taken`, `ideeen`, `projecten`, `betalingen`, `nieuws`, `trading` of `postvak`.
`nieuws` kent `?date=YYYY-MM-DD`; `trading` kent `?period=` (today, yesterday, this_week, last_week, last_7_days,
last_30_days, this_month, last_month) of `?from=&to=` (maximaal 400 dagen). Elk antwoord bevat `today` (Belgische datum).

Beveiliging (dit is een bewuste uitzondering op "de app gebruikt nooit de service-role-sleutel"):

- Elk adres vraagt de header `x-bot-key` met `BOT_API_KEY` (minimaal 32 tekens). Zonder juiste sleutel is het antwoord 404.
- GET leest; de enige schrijfactie is `POST /api/bot/postvak` (zie AI-postvak). De enige plek met de service-role-sleutel is `src/lib/bot/db.ts`. Die kan alleen SELECT doen, op een vaste lijst
  tabellen, altijd gefilterd op `ALLOWED_USER_ID`, met een maximum aantal rijen. De client verlaat die module nooit.
- Geen afbeeldingen, certificaten, tokens of wachtwoorden. Tests in `tests/security.test.ts` en `tests/bot.test.ts` falen als
  hier ooit iets schrijft, uploadt of naar buiten belt.
- Wat de bot opvraagt, gaat via je n8n naar OpenAI om het antwoord te maken. Zet een maandlimiet in je OpenAI-account.

Instellen:

1. Vercel → Environment Variables: `BOT_API_KEY` (lange willekeurige tekst) en `SUPABASE_SERVICE_ROLE_KEY` (Supabase →
   Project Settings → API Keys → de *secret* / service_role key). Redeploy.
2. n8n: credential *Header Auth* met naam `x-bot-key` en als waarde dezelfde `BOT_API_KEY`; credentials voor Telegram en OpenAI.
3. Importeer `telegram-bot-workflow.json`, kies de credentials en vul je Telegram chat-ID in bij het filter "Alleen ik".

## AI-postvak (je mails, gesorteerd door AI)

Menu **AI-postvak** toont nieuwe mails van dalfondigital@gmail.com, met categorie, dringendheid, samenvatting en wat je moet doen.
Gmail wordt alleen gelezen: afvinken of weghalen in het dashboard verandert daar niets.

1. **Database**: Supabase → SQL Editor → plak `supabase/migrations/20261223010000_mails.sql` → **Run**, en daarna
   `supabase/migrations/20261223030000_n8n_rechten.sql` → **Run** (geeft n8n alleen de rechten die het nodig heeft).
2. **Gmail**: maak op myaccount.google.com/apppasswords een app-wachtwoord (tweestapsverificatie moet aan staan).
3. **n8n**: workflow *Postvak - mails sorteren* → node *Nieuwe mail in Gmail* → IMAP-credential met gebruiker
   dalfondigital@gmail.com, het app-wachtwoord, host `imap.gmail.com`, poort 993, SSL aan. Daarna **Publish**.

De workflow zet mails met de service-sleutel in de tabel `mails`; ingelogd kun je daar niets aan toevoegen. De AI (Claude Haiku) krijgt
afzender, onderwerp en de eerste 6.000 tekens. Lukt sorteren niet, dan komt de mail toch binnen als "Nog niet door AI gesorteerd".
Demo-aanvragen van Payable staan altijd bij *Dringend*.

## Telegram-assistent

n8n-workflow *Dalfon-assistent (Telegram)*: antwoordt alleen op jouw Telegram-account, met Claude Haiku. Hij leest mails uit het
AI-postvak, taken, ideeën, projecten en betalingen, en zet voorstellen klaar in *Voorstellen*. Met de agenda-migratie (zie *Agenda*) kan hij ook
taken en ideeën toevoegen en afspraken/herinneringen beheren. Mails verstuurt hij nooit zelf: hij toont ontvanger, onderwerp en tekst
met **Verstuur/Annuleer**-knoppen en verstuurt pas na jouw tik (max. 10 mails per 24 uur, jouw tekst letterlijk). Hij wijzigt of
verwijdert geen bestaande taken of ideeën. De workflow praat rechtstreeks met Supabase (credential in n8n); `BOT_API_KEY` en de adressen onder *Bot* zijn daarvoor niet nodig.

1. Telegram → @BotFather → `/newbot` → kopieer de token.
2. n8n → Credentials → *Telegram API* → plak de token → naam **Dalfon assistent**. Gebruik nooit de token van een andere bot: elke bot
   kan maar één workflow aansturen.
3. Kies die credential in *Bericht van David* en *Stuur antwoord*, zet beide stappen aan en klik op **Publish**.
4. Stuur je bot `/start`.

## Agenda

Pagina **Agenda** (alleen admin): maandkalender met afspraken, herinneringen en de deadlines van je taken (`tasks.due_date`).
Een herinnering geeft een pushmelding op je toestel via `pg_cron` (elke minuut `send_due_reminders()`) en de bestaande push-pijplijn.
Hele-dag-afspraken hebben geen melding. Tijden zijn Belgische tijd.

1. Supabase → `supabase/migrations/20261225010000_agenda.sql` toepassen (tabel, pg_cron-taak en rechten voor de n8n-sleutel).
2. De bot mag daarna taken en ideeën toevoegen en `calendar_events` beheren; `ai_inbox` mag hij alleen op status bijwerken.
3. Dagelijks ochtendoverzicht: aparte n8n-workflow om 09:00 (Europe/Brussels) naar Telegram.

## Meldingen op je iPhone of computer

In **Instellingen → Meldingen** zet je per toestel meldingen aan. Je krijgt een seintje bij een nieuwe mail in het AI-postvak
(niet bij lage dringendheid, zoals reclame), bij een nieuw voorstel van de assistent en bij een taak die n8n toevoegt.

1. **Database**: Supabase → SQL Editor → plak `supabase/migrations/20261223020000_push.sql` → **Run** (na de mails-migratie).
2. **Vercel** (Production + redeploy): `VAPID_PUBLIC_KEY` en `VAPID_PRIVATE_KEY`. Maak ze één keer met `npx web-push generate-vapid-keys`.
   Verander ze daarna niet meer, anders moet je meldingen op elk toestel opnieuw aanzetten.
3. **iPhone** (iOS 16.4 of nieuwer): open het dashboard in Safari → Deel → **Zet op beginscherm**. Open de app vanaf het beginscherm →
   Instellingen → **Meldingen aanzetten** → Sta toe. Stond de app er al vóór deze versie? Verwijder hem dan eerst van het beginscherm.

Een trigger in de database zet de melding klaar en tikt `https://app.dalfonwork.shop/api/push` aan met alleen een willekeurig ID dat één
keer werkt. Verandert het adres van de app, pas het dan ook aan in de functie `queue_push`. Er gaan maximaal 10 meldingen per 5 minuten uit.

## Voorstellen (wat de bot mag toevoegen)

Menu **Voorstellen** (heette vroeger AI-postvak; het adres voor de bot is nog `/api/bot/postvak`). De Telegram-assistent kan nergens in je taken, ideeën, trades, betalingen of projecten schrijven. Hij
kan wel een **voorstel** klaarzetten in het postvak ("zet een taak klaar: bel de boekhouder voor 5 november"). Jij ziet het
daar en kiest: **Toevoegen aan taken / ideeën** (dan pas wordt het een echte taak of idee), **Gelezen** (bij een notitie)
of **Negeren**. Verwerkte en genegeerde voorstellen staan ingeklapt onderaan en zijn te verwijderen. Het menu toont een getal
bij nieuwe voorstellen.

1. **Database**: Supabase → SQL Editor → plak `supabase/migrations/20261031010000_ai_inbox.sql` → **Run**.
   Ingelogde gebruikers kunnen in die tabel niets zelf toevoegen, alleen lezen, afhandelen en verwijderen.
2. Er zijn geen nieuwe omgevingsvariabelen nodig (de bot gebruikt `BOT_API_KEY` en de service-role-sleutel, zoals hierboven).

Beveiliging van het schrijfpad:

- `POST /api/bot/postvak` met JSON `{ "kind": "task" | "idea" | "note" | "email", "to": "…", "title": "…", "text": "…", "due_date": "YYYY-MM-DD" }`
  (`text` en `due_date` zijn optioneel; een deadline telt alleen bij een taak). Zonder juiste `x-bot-key`: 404.
- Het gebruikers-ID komt uit de omgeving, nooit uit de aanvraag. Titel maximaal 120 tekens, tekst 2000, bericht 8000.
- Limieten: maximaal 30 voorstellen per 24 uur en 100 onbeoordeelde tegelijk (daarna antwoordt de app met 429).
- Er is in de bot-code precies één `insert`, en die staat in `src/lib/bot/db.ts` op de tabel `ai_inbox`. Een test faalt zodra er
  iets anders bij komt (update, delete, andere tabel, tweede insert).
- `GET /api/bot/postvak` laat de bot zijn eigen voorstellen teruglezen, zodat hij geen dubbele klaarzet.
- Teksten worden altijd als platte tekst getoond.

n8n (in de bestaande workflow, geen nieuwe import nodig): voeg twee HTTP Request Tools toe aan de AI Agent, beide met de
Header Auth-credential `x-bot-key`:
- `app_postvak`: GET `…/api/bot/postvak`, alleen lezen.
- `postvak_toevoegen`: POST `…/api/bot/postvak`, *Send Body* aan, JSON, velden `kind`, `title`, `text`, `due_date` laten invullen door het model.

### Mailconcepten verzenden (via je eigen n8n)

De assistent kan ook een **mailconcept** klaarzetten (`kind: "email"`, met `to`, `title` = onderwerp, `text` = mailtekst). Het
staat in het postvak met **Aan: …**. Jij kunt het **Bewerken** en daarna op **Verzenden naar …** klikken. Pas dan doet de app
één vaste POST naar jouw n8n-webhook, die de mail verstuurt vanuit een apart mailadres. De assistent verstuurt niets zonder jouw bevestiging.
Het concept blijft in het postvak staan: **Verzonden** of **Mislukt** (met foutmelding en "Opnieuw proberen").

1. **Database**: Supabase → SQL Editor → plak `supabase/migrations/20261031020000_ai_inbox_email.sql` → **Run**.
2. **n8n**: importeer `ab-mail-verzenden.json`, koppel bij *Mail verzenden* een SMTP-credential (apart mailadres, app-wachtwoord),
   vul daar het afzenderadres in, maak bij *Webhook* een Header Auth-credential met naam `x-mail-key` en een lange waarde, en publiceer.
3. **Vercel** (Production + redeploy): `MAIL_WEBHOOK_URL` (productie-webhook-URL) en `MAIL_WEBHOOK_KEY` (dezelfde waarde als in n8n, minimaal 32 tekens).
4. In n8n bij de Telegram-workflow: voeg bij `postvak_toevoegen` het veld `to` toe (zie bijgewerkte `TG_AGENT.json`).

Veiligheid: dit is de enige uitzondering op "de app belt niet naar buiten met schrijfacties". Alleen `src/lib/mail/send.ts` doet de
aanroep (POST, geen redirects, adres uit je eigen omgeving, sleutel alleen server-side), alleen na jouw klik. Maximaal 10 verzonden mails per 24 uur.
De ontvanger, het onderwerp (geen regeleinden) en de tekst worden gecontroleerd, en een rij wordt eerst op "bezig" gezet zodat dubbel klikken niet twee mails geeft.
Tests bewaken dit (`tests/security.test.ts`).

## Gebruikers (superadmin)

Menu **Gebruikers**, alleen zichtbaar en bruikbaar voor jou (het account in `ALLOWED_USER_ID`, de superadmin).

- **Aanmaken**: e-mailadres, tijdelijk wachtwoord (minstens 12 tekens, "Bedenk er een" maakt een sterk wachtwoord) en de functies die aan mogen. Je geeft het wachtwoord zelf door.
- **Functies per gebruiker**: Taken, Ideeën, Projecten, Betalingen, Trading en certificaten. Vandaag en Instellingen zijn voor iedereen; op Vandaag zie je alleen de blokken waar je recht op hebt.
- **Alleen voor jou, nooit toewijsbaar**: AI-postvak, n8n, de GitHub-koppeling bij projecten, de Telegram-bot, de mailverzending en Gebruikers zelf.
- **Wachtwoord resetten**: stel een nieuw wachtwoord in; de gebruiker kan het zelf wijzigen via "wachtwoord vergeten". Bestaande sessies lopen vanzelf af.
- **Verwijderen**: het account, al zijn gegevens en zijn bestanden (foto's) verdwijnen. Dat kan niet ongedaan worden gemaakt. Jezelf of een account dat je hier niet hebt aangemaakt kun je hier nooit wijzigen of verwijderen.
- Een nieuwe gebruiker begint met lege gegevens. Alle tabellen en bestandsmappen zijn per gebruiker afgeschermd (Row Level Security), dus niemand ziet gegevens van een ander.

Installatie:
1. **Database**: Supabase → SQL Editor → plak `supabase/migrations/20261031030000_user_access.sql` → **Run**.
2. Geen nieuwe omgevingsvariabelen: het beheer gebruikt dezelfde `SUPABASE_SERVICE_ROLE_KEY` als de bot (zet die in Vercel als dat nog niet zo is).

Beveiliging: dit is een bewuste uitzondering op "de app gebruikt de sleutel met volledige rechten niet". Alleen `src/lib/admin/users.ts` gebruikt hem voor het beheer, en elke functie daar controleert eerst dat jij de superadmin bent.
Tests bewaken dat ook de rest van de app de sleutel en de Auth-beheer-API niet gebruikt, dat elke functiemap de juiste functie controleert en dat elke tabel een eigen-rij-beleid heeft.

## Trade-uitkomst (TP / SL / BE)

Elke trade krijgt een label naast het bedrag: **TP** bij winst, **SL** bij verlies en **BE** (breakeven) bij een winst of verlies dat jij zo telt, of bij exact 0.
- Bij winst kies je TP of BE, bij verlies SL of BE (standaard TP/SL). Bij bestaande trades klik je op het label om te wisselen.
- De kleur van de trade verandert niet. De kalender toont per dag de uitkomsten (bv. "TP · 2 SL · BE"); export en de Telegram-bot nemen het label mee.
- Database: `supabase/migrations/20261107010000_trade_outcome.sql` (kolom `breakeven`, alleen `true` bij een verlies). Bestaande verliezen gelden als SL tot je ze aanpast.

## Tokens (superadmin)

Menu **Tokens**, alleen voor jou.
- **Verbruik deze maand**: Tavily-credits (gebruikt / limiet, met balk) en OpenAI-kosten sinds de 1e van de maand.
  - `TAVILY_API_KEY` in Vercel: je Tavily-sleutel. De app doet alleen `GET https://api.tavily.com/usage`.
  - `OPENAI_ADMIN_KEY` in Vercel: een **admin**-sleutel (`sk-admin-…`, aan te maken bij OpenAI → Organization → Admin keys). De app doet alleen `GET https://api.openai.com/v1/organization/costs`. Een gewone projectsleutel werkt hiervoor niet.
  - Ontbreekt een sleutel, dan staat er "Niet ingesteld"; de rest werkt gewoon.
- **Sleutels en vervaldata**: naam, waarvoor, waar hij staat (bv. "Vercel → omgevingsvariabelen"), vervaldatum en notitie. **Nooit de sleutel zelf**: er is geen veld voor, en tekst die op een sleutel lijkt wordt geweigerd.
- Verlopen of binnen 14 dagen: oranje/rood label, een teller in het menu en een melding op Vandaag.
- Database: `supabase/migrations/20261108010000_credentials.sql`.

Beveiliging: alleen `src/lib/usage/tavily.ts` en `src/lib/usage/openai.ts` gebruiken deze sleutels, server-side, met uitsluitend GET naar die ene vaste URL en zonder redirects te volgen. Tests bewaken dit.

## Kleuren personaliseren (Instellingen)

Voor elke gebruiker, per toestel (cookie, net als licht/donker):
- **Achtergrond**: Nachtblauw (standaard), Grafiet, Zwart / wit, Bos, Aubergine, Zand. Elk palet heeft een donkere en een lichte versie.
- **Tekstkleur**: Standaard, Hoog contrast, Zacht, Warm.
- **Accentkleur**: de vaste kleuren of een **eigen kleur** via de kleurkiezer; de app kiest zelf zwarte of witte tekst op knoppen.
- **Kleuren terug naar standaard** zet alles terug (het thema blijft).

Een test (`tests/appearance-colors.test.ts`) controleert dat elke combinatie leesbaar blijft (tekst ≥ 7:1, grijze tekst ≥ 4,5:1). Alleen waarden uit vaste lijsten of een gecontroleerde hexkleur komen in de pagina.

## Boekhouding

Menu **Boekhouding**: trading-inkomsten en -uitgaven per maand, in euro. Een bedrag met een min is een uitgave, zonder min een inkomst (knop ± op gsm).
- Per regel: maand, bedrag, categorie (Accounts en challenges, Payouts, Software en tools, Advies en boekhouding, Overig) en omschrijving.
- Overzicht: netto sinds de eerste maand, totaal inkomsten en uitgaven, **Waaraan** (per categorie) en **Per maand** (saldo van de maand en totaal tot dan).
- Eigen functie `accounting`: standaard **uit** voor nieuwe gebruikers; de superadmin zet ze aan bij Gebruikers.
- Database: `supabase/migrations/20261115010000_ledger.sql` (tabel `ledger_entries` en de functie toegelaten in `user_access`).

## Mobiel menu

Op een gsm staat bovenaan het logo en een **hamburgerknop**. Die opent een paneel met alle pagina's, Instellingen, de
thema-knop, je e-mailadres en Uitloggen (sluit met het kruisje, buiten tikken, Escape of na het kiezen van een pagina).
Een stipje op de knop laat zien dat er nieuwe voorstellen in het postvak staan. De onderbalk is weggehaald; op de computer
blijft de zijbalk.

## Trading-journal

1. **Database**: Supabase → SQL Editor → plak `supabase/migrations/20261012040000_trading.sql` → **Run**.
   Dit maakt de tabel `trades` én de privé-opslagmap `trade-images` voor afbeeldingen.
2. Code pushen. Er zijn geen nieuwe omgevingsvariabelen nodig.

Hoe het werkt:

- **Trading** in het menu toont een maandkalender (maandag eerst). Elke dag met trades kleurt groen of rood en toont het dagtotaal; staan er meer trades op één dag, dan zie je ook hoeveel.
- Klik een dag om er trades aan toe te voegen: resultaat in USD (bv. `120,50` of `-45`), optioneel een notitie en **tot 6 afbeeldingen**. Meerdere trades per dag kan altijd.
- Bovenaan staat het maandtotaal met het aantal trades en groene en rode dagen. Onder de kalender staat het totaal **per week**
  (alleen de dagen binnen de getoonde maand tellen mee).
- Afbeeldingen worden in je browser verkleind (max. 1600 px) en bewaard in een **privé** map die alleen jouw account kan lezen.
  Ze worden alleen getoond via je ingelogde app, nooit via een openbare link. Alleen JPG, PNG en WEBP; het type wordt aan de inhoud herkend.
- Afbeeldingen worden één voor één geüpload (een eigen verzoek per afbeelding), omdat Vercel maar ongeveer 4,5 MB per verzoek toelaat.
  Voor meerdere afbeeldingen per trade voer je eenmalig `supabase/migrations/20261021010000_trade_images.sql` uit; bestaande afbeeldingen worden daarbij overgenomen.
- Bedragen: geen duizendtalscheiding, dus `1250` en niet `1.250`.

---

## Certificaten

Op de Trading-pagina, tabblad **Certificaten** (`/trading/certificaten`): upload een trading-certificaat (afbeelding,
optioneel) met titel, datum en tekst. De lijst staat automatisch op datum van het certificaat, de meest recente
bovenaan. Afbeeldingen staan in de privé-bucket `certificate-images`. Migratie:
`supabase/migrations/20261027010000_certificates.sql`.

## Ideeën

Menu **Ideeën**: schrijf een idee op met titel, uitleg (optioneel) en een afbeelding (optioneel). Elk idee heeft een
status: **Nieuw**, **Uitgewerkt** of **Geschrapt** (geschrapte ideeën staan ingeklapt onderaan). Ideeën staan niet op
Vandaag.

Eenmalig in Supabase → SQL Editor uitvoeren: `supabase/migrations/20261013010000_ideas.sql` (maakt de tabel `ideas` en
de privé-bucket `idea-images`, met dezelfde regels als bij trading).

## Nieuws vandaag (USD) op Vandaag

Op **Vandaag** staat een blok met het USD-nieuws van vandaag uit de gratis ForexFactory-weekkalender: **rood** (hoge
impact), **geel** (midden) en **bank holidays**. Tijden in Belgische tijd; events die al voorbij zijn worden gedimd.

- De app haalt de kalender zelf op (alleen lezen, één vast adres, geen sleutel). Het antwoord wordt hooguit om de 6 uur
  vernieuwd, want de kalender verandert zelden. Op maandagochtend (nieuwe week) probeert de app sneller opnieuw.
- Er is niets om in te stellen en er is geen n8n voor nodig.
- Lukt het ophalen niet, dan staat er een melding in dat blok; de rest van Vandaag blijft werken.

## Uiterlijk (Instellingen)

Menu **Instellingen** (tandwiel onderaan het menu, of bovenaan op gsm): kies **Donker** of **Licht** en een
**accentkleur** (iris, blauw, turkoois, oranje, roze, paars). De zon/maan-knop wisselt snel tussen donker en licht.
De keuze wordt per toestel bewaard in een cookie (geen database, geen geheimen). Alle kleuren zijn getest op leesbaarheid.

## Indeling van Vandaag

Onder **Instellingen → Indeling van Vandaag** zet je de blokken van Vandaag (Nieuws, Taken, Betalingen) met de pijltjes
in je eigen volgorde. Het statuspaneel ("draait alles?") blijft altijd bovenaan. De volgorde wordt in je account
bewaard en geldt dus op al je toestellen.

Bij **Instellingen → Nieuws: welke folders** kies je welke ForexFactory-folders (rood, oranje, geel, bank holiday) je op
Vandaag ziet; minstens één blijft aan.

Eenmalig in Supabase → SQL Editor uitvoeren: `supabase/migrations/20261013020000_user_settings.sql`.

## AI Clipper koppelen

De tab **AI Clipper** toont live alle clips uit je AI Clipper (repo `aiclipper`), elke minuut ververst. Een nieuwe clip in de clipper verschijnt dus vanzelf. Alleen lezen, alleen voor de beheerder.

1. Open in n8n op je VPS de workflow **AI Clipper – Dashboard feed (Studio)** en zet hem aan (Publish). Die leest dezelfde clips-tabel als de Clipper Studio, dus elke clip in de Studio staat ook hier.
2. Kopieer de **Production URL** van de node "Dashboard webhook" (eindigt op `/webhook/clipper-dashboard`).
3. Zet in Vercel → Settings → Environment Variables:
   - `AICLIPPER_FEED_URL` = die Production URL
   - `AICLIPPER_FEED_KEY` = de geheime sleutel uit de node "Sleutel juist?" van die workflow (het veld rechts, Value 2)
4. Redeploy.

De sleutel blijft op de server en komt nooit in de browser.

## Beveiliging in het kort

| Laag | Wat het doet |
|---|---|
| Registratie uit in Supabase | Niemand kan zelf een account maken |
| Bot-adressen | Lezen uit vaste tabellen; schrijven alleen in het AI-postvak. Geheime sleutel nodig, alleen jouw gegevens (zie hoofdstukken Bot en AI-postvak) |
| `ALLOWED_USER_ID` | Zelfs een ander geldig account komt er niet in. Ontbreekt de waarde, dan komt níemand binnen |
| `src/proxy.ts` | Stuurt niet-ingelogde bezoekers meteen naar /login |
| `requireUser()` in elke pagina en actie | De echte controle, server-side, bij de Supabase Auth-server |
| Row Level Security | De database zelf geeft alleen jouw rijen terug, ook als de code ooit een fout bevat |
| Server Actions | Ingebouwde CSRF-controle (Origin vs Host), alleen POST |
| Headers | CSP, geen iframes, geen indexering door zoekmachines (behalve `/digital`), HSTS |
| Inlogpogingen | Supabase beperkt zelf het aantal pogingen (instelbaar bij **Authentication → Rate Limits**) |
| Geheimen | Geen enkel geheim in de browser. De service-role key staat alleen in Vercel en wordt alleen door de alleen-lezen bot-lezer gebruikt; een test bewaakt dat |

**Externe diensten:** de app maakt geen verbinding met de API's van Vercel, Railway of n8n. Het uitgaande verkeer is de online-check
(`src/lib/status/check.ts`, een GET naar de adressen die jij zelf invult), het lezen van de laatste commit (`src/lib/github/client.ts`)
en het lezen van je eigen n8n-statusadres (`src/lib/n8n/client.ts`). Tests in `tests/security.test.ts` controleren dat dit de enige drie bestanden zijn die naar buiten bellen, dat het alleen GET gebruikt, en dat elk adres eerst gevalideerd wordt.

## Tests

```
tests/auth-rules.test.ts   toegangsregels, publieke paden, veilige doorverwijzing
tests/tasks.test.ts        indeling van taken, labels, datums (Belgische tijd), validatie
tests/status.test.ts       "Alles draait" verschijnt nooit bij onbekende status
tests/status-check.test.ts URL-regels (geen IP's/intern), wat telt als online, foutmeldingen
tests/projects.test.ts     validatie, volgorde verplaatsen, van resultaten naar statuszin
tests/trading.test.ts      kalenderraster, weektotalen, bedragen, afbeeldingscontrole
tests/n8n.test.ts          n8n-antwoord inlezen, gevaarlijke links, statuslabels
tests/payments.test.ts     doordraaien van datums, groepen, bedragen, validatie
tests/github.test.ts       repo-naam en commit-gegevens (strenge validatie)
tests/security.test.ts     geen geheimen in de browser, elke pagina/actie controleert login
```

## Back-ups

**Instellingen → Back-up → Alles downloaden** geeft al je gegevens in één JSON-bestand (alleen superadmin).
Foto's zitten er niet in; die staan in Supabase → **Storage**.

## Mappen

```
src/
  proxy.ts                  sessie verversen + doorsturen naar /login
  app/(auth)/               inloggen, wachtwoord vergeten
  app/(app)/                alles achter de login (Vandaag, Taken, Trading, …)
  app/auth/callback/        landingsplek voor links uit e-mails
  components/               layout, navigatie, takenlijst, statuspaneel
  lib/auth.ts               requireUser(): de enige toegangscontrole
  lib/tasks/                logica, validatie en database-toegang voor taken
  lib/trading/              kalenderlogica, validatie, afbeeldingsregels en database-toegang voor trades
  lib/payments/             logica, validatie en database-toegang voor betalingen
  lib/ideas/                logica, validatie, afbeeldingsregels en database-toegang voor ideeën
  lib/forex/                USD-nieuws: regels + de ene plek die de ForexFactory-kalender leest
  lib/appearance*.ts        thema en accentkleur (cookie)
  lib/projects/             logica, validatie en database-toegang voor projecten
  lib/status/summary.ts     regels voor de statuszin op Vandaag
  lib/n8n/                  n8n-status lezen: regels + de ene plek die het adres ophaalt
  lib/github/               GitHub lezen: regels + de ene plek die met GitHub praat
  lib/status/check*.ts      online-check (pure regels + de ene plek die naar buiten belt)
supabase/migrations/        SQL om de database op te zetten (volgorde: tasks, projects, github_repo, payments, trading, ideas, user_settings, trade_images, certificates, ai_inbox)
supabase/seed/              optioneel startvoorbeeld met je projecten
tests/                      Vitest-tests
```

## Publieke homepage: DALFON Digital Technologies (`/digital`)

De homepage voor klanten staat in dezelfde app onder `/digital` (publiek, zonder login). Op
www.dalfonwork.shop toont `/` automatisch `/digital` (zie `landingRewrite` in `src/lib/aanvragen/logic.ts`).

**Pagina's**

| Adres | Inhoud |
| --- | --- |
| `/digital` | Home: intro, de vier diensten, concepten |
| `/digital/services` | Overzicht van de diensten |
| `/digital/services/websites`, `/apps`, `/chatbots`, `/automation` | Eén dienst, breed uitgelegd |
| `/digital/about` | Wie we zijn, werkwijze, technologie |
| `/digital/privacy` | Privacyverklaring (link onderaan elke pagina en bij het formulier) |
| `/digital/contact` | WhatsApp, telefoon, e-mail en het formulier (`?service=app` zet de keuze klaar) |

**Talen**

Engels is de standaard en staat op `/digital`. De andere talen hebben dezelfde pagina's onder
`/digital/nl`, `/digital/fr`, `/digital/de` en `/digital/es`. De bezoeker wisselt met de knop in de bovenbalk.

- Teksten: één bestand per taal in `src/lib/digital/i18n/` (`ui` = menu, formulier, assistent en intro; `pages` = de pagina's).
  Verander je iets in één taal, pas dan ook de andere aan. `tests/talen.test.ts` ziet het als er een tekst ontbreekt.
- Adressen: `src/lib/digital/i18n/routes.ts`. De oude Nederlandse adressen (`/digital/diensten`, …) sturen door.
- Privacyverklaring: `pages.privacy` per taal. Google verwijst naar `/digital/privacy` voor de mailtool, dus laat dat adres staan.
  Komt er een dienst bij die gegevens ziet, of verandert de mailtool? Pas dan de tekst én de datum aan in alle talen.
- Aanvragen komen altijd in het Nederlands binnen in het dashboard, met de taal van de bezoeker erbij.

**Vindbaar in Google**

Alleen de publieke site mag in Google staan. Al de rest krijgt `noindex` (`src/lib/digital/seo.ts`), ook nieuwe pagina's.
`/sitemap.xml` somt alle pagina's in alle talen op en `/robots.txt` verwijst ernaar. Het vaste adres is www.dalfonwork.shop (`SITE_ORIGIN`).

De 3D, het menu en de assistent staan in `src/app/digital/layout.tsx`. Ze blijven staan als je van
pagina wisselt; de camera vliegt gewoon door.

**Lokaal bekijken**

```bash
npm install
npm run dev
# open http://localhost:3000/digital
```

Handig tijdens het testen:

- `/digital?intro=volledig` speelt de lange intro (11 s), `?intro=kort` de korte (2 s), `?intro=uit` geen.
- Buiten productie bevriest `&introT=4.2` de intro op 4,2 seconden (voor screenshots).
- "Minder beweging" in je systeem of in het tandwiel rechtsboven zet intro en 3D-camera uit.

**De 3D-kern**

Alles wordt in code berekend, er zijn geen 3D-bestanden.

- `scene/core/geometry.ts`: vormen (252 pantserplaten, gefreesde ringen, de vierdimensionale 24-cel, ruistextuur).
- `scene/core/Core.tsx`: de kern zelf. `scene/core/Lab.tsx`: studiolicht, vloer, datastromen, nevel en stof.
- `shaders/core.ts`: plasma, pantserbeweging, bliksems en vloer.
- `lib/digital/sceneState.ts`: de knoppen waar intro en scroll aan draaien (`explode`, `aperture`, `coreDim`, camera).
- `lib/digital/director.ts`: de camerastand per sectie (`data-pose` in de HTML). `CameraRig` veert er elk beeld
  naartoe en is na de intro de enige die de camera beweegt.
- `lib/digital/quality.ts`: zwaarte per toestel. Haalt een toestel het niet vlot,
  dan daalt eerst de scherpte en als laatste de nabewerking, nooit tijdens het scrollen.

**Aanvragen (leads)**

Het formulier en de assistent sturen naar `POST /api/lead`. Die bewaart in de tabel `leads`
(migratie `supabase/migrations/20261221010000_leads.sql`, zelf draaien in de Supabase SQL Editor)
en/of stuurt door naar n8n. Je ziet ze in het dashboard onder **Aanvragen**.

| Variabele | Nodig | Uitleg |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `ALLOWED_USER_ID` | ja | Zelfde als voor het dashboard; leads worden aan `ALLOWED_USER_ID` gekoppeld. |
| `N8N_WEBHOOK_URL` | nee | https-webhook van n8n die elke lead als JSON krijgt. |
| `N8N_WEBHOOK_KEY` | nee | Minstens 16 tekens; meegestuurd als header `x-dalfon-key`, zodat n8n kan controleren dat het van jou komt. |

Als Supabase én n8n allebei mislukken, krijgt de bezoeker een melding met het e-mailadres.

**Deployen op Vercel**: gewoon pushen naar `main`; Vercel bouwt automatisch. Zet de variabelen
hierboven bij Project → Settings → Environment Variables en klik daarna op Redeploy.

**Waar staat wat**

- `src/app/digital/` – pagina, metadata, JSON-LD en stijlen (`digital.css`, alles onder `.dd`).
- `src/components/digital/intro/` – energiekern, deeltjeslogo, schokgolf en de tijdlijnen van de intro.
- `src/components/digital/scene/` – de 3D-scène (eigen chunk), camera, nabewerking en `PageDirector` (meet secties, laat blokken verschijnen).
- `src/components/digital/assistant/` – DALFON AI. De vragen en antwoorden staan in `flows.json`
  (`{ id, say, options: [{ label, next, set }] }`), in het Nederlands. De vertalingen staan per taal bij `ai.flow`,
  met de knoppen in dezelfde volgorde. Vrije tekst gaat naar
  `answerFreeText` in `src/lib/digital/assistant.ts`, de plek voor een taalmodel later.
- `src/lib/digital/i18n/` – alle teksten, per taal. `src/lib/digital/content.ts` – contactgegevens en technologieën.

**Prestaties en terugval**

- Scrollen doet de browser zelf. Zet geen `backdrop-filter`, `mix-blend-mode` of scroll-bibliotheek terug boven
  de 3D: die lieten het scrollen haperen.
- De 3D laadt pas na de eerste weergave, als aparte chunk, met een laadbalk als dat langer dan 0,3 s duurt.
- Kwaliteit per toestel: 40.000 deeltjes op desktop, 24.000 op middenklasse, 12.000 op gsm (zonder
  nabewerking). Zakt de framerate, dan gaat de kwaliteit vanzelf een stap omlaag; "3D in hoge
  kwaliteit" uitzetten doet hetzelfde. Een verborgen tabblad rendert niets.
- Zonder WebGL: geen 3D, wel een CSS-kern, de korte intro en een volledig werkende assistent.
