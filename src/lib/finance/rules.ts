import { z } from "zod";

/**
 * Live BTC-koers in euro én dollar via CoinGecko (gratis, zonder sleutel). Vast adres, nooit uit invoer.
 * Uit de twee koersen volgt ook de dollar→euro-koers (voor propfirm-payouts), zonder extra dienst.
 */
export const BTC_PRICE_URL = "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur,usd";

const priceSchema = z.object({
  bitcoin: z.object({ eur: z.number().positive().finite(), usd: z.number().positive().finite().optional() }),
});

export type BtcPrices = { eur: number; usd: number | null };

const sane = (v: number) => v >= 100 && v <= 100_000_000;

/** Antwoord van CoinGecko → koersen, of null als het er raar uitziet. */
export function parseBtcPrices(json: unknown): BtcPrices | null {
  const parsed = priceSchema.safeParse(json);
  if (!parsed.success) return null;
  const { eur, usd } = parsed.data.bitcoin;
  // Gezond-verstand-grens: alles daarbuiten is een fout antwoord.
  if (!sane(eur)) return null;
  return { eur, usd: usd !== undefined && sane(usd) ? usd : null };
}

/** Alleen de koers in euro (zoals voorheen). */
export function parseBtcPrice(json: unknown): number | null {
  return parseBtcPrices(json)?.eur ?? null;
}

/** Hoeveel euro één dollar waard is, afgeleid uit de BTC-koersen. Null als het niet klopt. */
export function usdToEurRate(prices: BtcPrices | null): number | null {
  if (!prices?.usd) return null;
  const rate = prices.eur / prices.usd;
  return rate >= 0.5 && rate <= 2 ? rate : null;
}

/** Dollarcent → eurocent met een koers, afgerond op de cent. */
export function usdCentsToEur(usdCents: number, rate: number): number {
  return Math.round(usdCents * rate);
}
