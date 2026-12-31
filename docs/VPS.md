# n8n op je eigen VPS achter een eigen domein

Sinds 31 december 2026 draait n8n op `https://n8n.dalfonwork.shop` (Windows-VPS, met Caddy ervoor). Het oude ngrok-adres wordt niet meer gebruikt.
Hieronder staat hoe je n8n met Docker naar een andere VPS verhuist.
Deze stappen doe je zelf: er komen wachtwoorden en sleutels aan te pas, die nooit in een chat horen.

## 1. Domein
Maak bij je domeinbeheerder een A-record, bijvoorbeeld `n8n.dalfonwork.shop`, naar het IP-adres van de VPS.

## 2. Eerst een kopie van de huidige n8n
Op de machine waar n8n nu draait, bewaar je de hele n8n-map (`~/.n8n` of het Docker-volume).
Daarin staat de **encryptiesleutel** (`config`, of de variabele `N8N_ENCRYPTION_KEY`). Zonder die sleutel
werken je opgeslagen koppelingen niet meer. Gebruik op de VPS dezelfde n8n-versie, of een nieuwere.

## 3. Op de VPS (met Docker)
Map `/opt/n8n` met twee bestanden.

`docker-compose.yml`:

```yaml
services:
  caddy:
    image: caddy:2
    restart: unless-stopped
    ports: ["80:80", "443:443"]
    volumes: ["./Caddyfile:/etc/caddy/Caddyfile:ro", "caddy_data:/data"]
  n8n:
    image: docker.n8n.io/n8nio/n8n:<jouw huidige versie>
    restart: unless-stopped
    environment:
      - N8N_HOST=n8n.dalfonwork.shop
      - N8N_PROTOCOL=https
      - WEBHOOK_URL=https://n8n.dalfonwork.shop/
      - N8N_PROXY_HOPS=1
      - GENERIC_TIMEZONE=Europe/Brussels
      - TZ=Europe/Brussels
    volumes: ["./data:/home/node/.n8n"]
volumes:
  caddy_data:
```

`Caddyfile` (Caddy regelt zelf het https-certificaat):

```
n8n.dalfonwork.shop {
  reverse_proxy n8n:5678
}
```

Zet de kopie uit stap 2 in `/opt/n8n/data`, geef de map aan gebruiker 1000
(`sudo chown -R 1000:1000 data`) en start met `docker compose up -d`.
Open alleen poort 80, 443 en je SSH-poort in de firewall.

## 4. Omschakelen
1. Zet de **oude** n8n helemaal uit. Twee tegelijk geeft dubbele berichten en Telegram kiest er maar één.
2. Zet in de nieuwe n8n je workflows even uit en weer aan. Zo meldt Telegram het nieuwe adres aan.
3. Pas in Vercel aan: `N8N_STATUS_URL`, `MAIL_WEBHOOK_URL`, `N8N_WEBHOOK_URL` en eventuele clipper-adressen. Daarna **Redeploy**.
4. Verandert het adres, vraag Claude dan om het oude adres in de workflows en in de code (`src/lib/env.ts`) te vervangen, en pas het aan in de NinjaTrader-add-on.
5. Test: stuur Eunice "hoi", kijk op Overzicht of n8n "Draait" toont.

## 5. Back-up
Zet een dagelijkse kopie van `/opt/n8n/data` op een andere plek.
