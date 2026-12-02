import "server-only";
import { BTC_PRICE_URL, parseBtcPrices, type BtcPrices } from "./rules";

const TIMEOUT_MS = 5000;
const MAX_BYTES = 10_000;
/** Koers hooguit om de 5 minuten opnieuw ophalen. */
const REVALIDATE_S = 5 * 60;

/**
 * Enige plek die met CoinGecko praat, en alleen om te LEZEN:
 * - uitsluitend GET naar één vast adres, zonder body en zonder inloggegevens
 * - redirects worden niet gevolgd
 * - het antwoord wordt gevalideerd; bij twijfel null (dan toont de pagina "koers onbekend")
 */
export async function loadBtcPrices(): Promise<BtcPrices | null> {
  try {
    const response = await fetch(BTC_PRICE_URL, {
      method: "GET",
      redirect: "manual",
      next: { revalidate: REVALIDATE_S },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: "application/json", "user-agent": "DalfonDashboard-ReadOnly/1.0" },
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return null;
    }
    const text = await response.text();
    if (text.length > MAX_BYTES) return null;
    return parseBtcPrices(JSON.parse(text));
  } catch {
    console.error("BTC-koers laden mislukt");
    return null;
  }
}

/** Alleen de koers in euro. */
export async function loadBtcPriceEur(): Promise<number | null> {
  return (await loadBtcPrices())?.eur ?? null;
}
