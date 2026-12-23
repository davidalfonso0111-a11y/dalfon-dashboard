# Dalfon Dashboard — stand van zaken

Bijgewerkt: 8 november 2026. Live op https://app.abtest.website.
Open punten staan als issues met label `backlog` in deze repo.
Werkwijze: issue → branch → preview → naar main na akkoord van Axel. Nieuwe SQL staat in `supabase/migrations/`.

## Wat er staat

Sinds december 2026 in de huisstijl van Dalfon Digital Technologies (inktzwart, wit, elektrisch blauw, Montserrat + Inter).
Nieuw: **Overzicht** (vandaag/maand verdiend, vermogen, taken, projecten, clip-views, grafieken), **Projecten** gekoppeld
aan **Ideeën** (voorgestelde projecten, voortgang-schuifbalk, intern/extern, verdiensten), **AI Clipper** (clips, views,
campagnes, uitbetalingen) en **Financiën** (vermogen met BTC, verdiensten per bron).

| Onderdeel | Wat het doet | Wie |
|---|---|---|
| Vandaag | Projectstatus, taken, betalingen (7 dagen), USD-nieuws, eigen volgorde, waarschuwing bij vervallende sleutels | iedereen (blokken volgens rechten) |
| Taken, Ideeën, Betalingen, Projecten | Beheer; projecten met online-check (GitHub-commit alleen superadmin) | per functie |
| Trading + Certificaten | Kalender, afbeeldingen, export (PDF/.md), uitkomst TP/SL/BE, knop ± voor verlies op gsm | functie Trading |
| AI-postvak | Mails van dalfondigital@gmail.com, via n8n door AI gesorteerd op categorie en dringendheid | superadmin |
| Meldingen | Seintje op iPhone of computer bij nieuwe mail, voorstel of taak (Instellingen) | iedereen, per toestel |
| Voorstellen | Voorstellen van de Telegram-assistent goedkeuren; mailconcepten bewerken en verzenden via eigen n8n | superadmin |
| n8n | Status van de workflows (AB, Oronero) | superadmin |
| Tokens | Live verbruik Tavily/OpenAI, sleutels met vervaldatum (nooit de waarde) | superadmin |
| Gebruikers | Aanmaken, functies per gebruiker, wachtwoord resetten, verwijderen | superadmin |
| Instellingen | Indeling Vandaag, nieuwsfilters, licht/donker, achtergrond, tekstkleur, accent (ook eigen kleur) | iedereen |

**Telegram-assistent** (n8n): leest taken, ideeën, projecten, betalingen, nieuws, trading, postvak en n8n-status; zet voorstellen en mailconcepten in het postvak; zoekt online en leest pagina's (Tavily). Versturen gebeurt nooit door de bot, alleen na een klik in de app.

## Beveiliging in het kort
- Row Level Security op elke tabel en bestandsmap; gebruikers zien elkaars gegevens nooit.
- Service-role-sleutel alleen in `src/lib/bot/db.ts` (lezen + insert in `ai_inbox`) en `src/lib/admin/users.ts` (gebruikersbeheer, alleen superadmin).
- Uitgaand schrijven alleen in `src/lib/mail/send.ts` (POST naar eigen n8n na klik). Uitgaand lezen alleen naar vaste adressen (online-check, GitHub, n8n-status, nieuws, Tavily, OpenAI).
- Tests in `tests/security.test.ts`, `tests/users.test.ts` en `tests/tokens.test.ts` bewaken dit.

## Omgevingsvariabelen
Zie `.env.example`. Sleutels staan als Sensitive in Vercel en nooit in de code of de chat.

## Open punten
Zie de issues met label `backlog`: sms via Textbelt, ochtendbrief, spraakberichten, tradingstatistieken, account/setup per trade, GitHub-token vernieuwen (vóór ±10 jan 2027), blootgestelde sleutels vervangen, bot zonder service-role, kleine open punten.
