import { z } from "zod";

/**
 * Live BTC-koers in euro via CoinGecko (gratis, zonder sleutel). Vast adres, nooit uit invoer.
 */
export const BTC_PRICE_URL = "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur";

const priceSchema = z.object({ bitcoin: z.object({ eur: z.number().positive().finite() }) });

/** Antwoord van CoinGecko → koers in euro, of null als het er raar uitziet. */
export function parseBtcPrice(json: unknown): number | null {
  const parsed = priceSchema.safeParse(json);
  if (!parsed.success) return null;
  const eur = parsed.data.bitcoin.eur;
  // Gezond-verstand-grens: alles daarbuiten is een fout antwoord.
  return eur >= 100 && eur <= 100_000_000 ? eur : null;
}
