# Dalfon Dashboard — stand van zaken

Bijgewerkt: 25 december 2026. Live op https://app.dalfonwork.shop.
Open punten staan als issues met label `backlog` in deze repo.
Werkwijze: issue → branch → preview → naar main na akkoord van David. Nieuwe SQL staat in `supabase/migrations/`.

## Wat er staat

Sinds december 2026 in de huisstijl van Dalfon Digital Technologies (inktzwart, wit, elektrisch blauw, Montserrat + Inter).
Nieuw: **Overzicht** (vandaag/maand verdiend, vermogen, taken, projecten, clip-views, grafieken), **Projecten** gekoppeld
aan **Ideeën** (voorgestelde projecten, voortgang-schuifbalk, intern/extern, verdiensten), **AI Clipper** (clips, views,
campagnes, uitbetalingen) en **Financiën** (vermogen met BTC, verdiensten per bron).

| Onderdeel | Wat het doet | Wie |
|---|---|---|
| Overzicht | Status van n8n, projecten en links; agenda, dringende mails, taken, nieuws, betalingen (zonder bedragen), eigen volgorde | iedereen (blokken volgens rechten) |
| Agenda | Afspraken, herinneringen, deadlines, reeksen, export als agendabestand | superadmin |
| Zoeken | Zoekt in alles wat je mag zien | iedereen |
| Wat deed Eunice | Wijzigingen van de Telegram-assistent, terug te draaien | superadmin |
| Taken, Ideeën, Betalingen, Projecten | Beheer (taken met prioriteit, subtaken, herhaling); projecten met online-check (GitHub-commit alleen superadmin) | per functie |
| Trading + Certificaten | Kalender, afbeeldingen, export (PDF/.md), uitkomst TP/SL/BE, knop ± voor verlies op gsm | functie Trading |
| AI-postvak | Mails van dalfondigital@gmail.com, via n8n door AI gesorteerd op categorie en dringendheid | superadmin |
| Meldingen | Seintje op iPhone of computer bij nieuwe mail, voorstel of taak (Instellingen) | iedereen, per toestel |
| Voorstellen | Mails die Eunice klaarzette en hun status (alleen bekijken of weghalen; goedkeuren kan enkel in Telegram) | superadmin |
| n8n | Status van de workflows (AB, Oronero) | superadmin |
| Tokens | Live verbruik Tavily/OpenAI, sleutels met vervaldatum (nooit de waarde) | superadmin |
| Gebruikers | Aanmaken, functies per gebruiker, wachtwoord resetten, verwijderen | superadmin |
| Instellingen | Back-up, tweestapsverificatie, indeling Overzicht, nieuwsfilters, licht/donker, achtergrond, tekstkleur, accent (ook eigen kleur) | iedereen |

**Eunice** (@AssistentEunice_bot, n8n *Dalfon-assistent (Telegram)*): leest en beheert taken, ideeën, projecten, agenda,
betalingen en boekhouding; elke wijziging staat onder "Wat deed Eunice". Mails verstuurt ze alleen na een tik op Verstuur.
Ze neemt ook de clipper, de trading-coach en de dagelijkse berichten voor David over. Ze verplaatst nooit geld.

**Foutmeldingen:** de n8n-workflow *Dalfon – foutmelding via Eunice* stuurt een bericht als een andere workflow mislukt.
Koppel nieuwe workflows via Settings → Error workflow. Naar een eigen server verhuizen: zie [VPS.md](VPS.md).

## Beveiliging in het kort
- Row Level Security op elke tabel en bestandsmap; gebruikers zien elkaars gegevens nooit.
- Service-role-sleutel alleen in `src/lib/bot/db.ts` (lezen + insert in `ai_inbox`) en `src/lib/admin/users.ts` (gebruikersbeheer, alleen superadmin).
- Tweestapsverificatie wordt ook in de database afgedwongen (`supabase/migrations/20261225070000_tweestaps_afdwingen.sql`).
  Telefoon kwijt: verwijder de factor in Supabase (`delete from auth.mfa_factors where user_id = …`).
- De app verstuurt zelf geen mails; dat doet n8n na een tik op Verstuur in Telegram. Uitgaand lezen alleen naar vaste adressen (online-check, GitHub, n8n-status, nieuws, Tavily, OpenAI).
- Tests in `tests/security.test.ts`, `tests/users.test.ts` en `tests/tokens.test.ts` bewaken dit.

## Omgevingsvariabelen
Zie `.env.example`. Sleutels staan als Sensitive in Vercel en nooit in de code of de chat.

## Open punten
Zie de issues met label `backlog`: sms via Textbelt, ochtendbrief, spraakberichten, tradingstatistieken, account/setup per trade, GitHub-token vernieuwen (vóór ±10 jan 2027), blootgestelde sleutels vervangen, bot zonder service-role, kleine open punten.
