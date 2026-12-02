import "server-only";
import type { LoadResult } from "@/lib/result";
import type { WiseResult } from "@/lib/wise/client";
import type { BtcWalletResult } from "@/lib/btcwallet/client";
import { cryptoToAuto, walletToAuto, wiseToAuto, type AutoItem, type CryptoChange } from "./auto";

/** Wise-transacties en crypto-wijzigingen samen als automatische regels, plus meldingen voor wat ontbreekt. */
export function buildAuto(
  wise: WiseResult,
  crypto: LoadResult<CryptoChange[]>,
  btcPriceEur: number | null,
  wallet: BtcWalletResult,
): { items: AutoItem[]; notes: string[] } {
  const notes: string[] = [];
  let items: AutoItem[] = [];

  if (wise.state === "off") notes.push("Wise is nog niet gekoppeld: Wise-transacties verschijnen hier zodra de token in Vercel staat.");
  else if (wise.state === "error") notes.push(`Wise-transacties laden lukte niet: ${wise.detail}`);
  else if (wise.data.transactions && !wise.data.transactions.ok)
    notes.push(`Wise-transacties laden lukte niet: ${wise.data.transactions.detail}`);
  else if (wise.data.transactions?.ok) {
    items = items.concat(wiseToAuto(wise.data.transactions.data));
    if (wise.data.transactions.truncated) notes.push("Erg veel Wise-transacties: alleen de eerste 2.000 zijn meegeteld.");
  }

  if (!crypto.ok) notes.push("Crypto-wijzigingen nog niet beschikbaar (voer het SQL-bestand uit in Supabase).");
  else items = items.concat(cryptoToAuto(crypto.data, btcPriceEur));

  if (wallet.state === "error") notes.push(`Je bitcoin-wallet laden lukte niet: ${wallet.detail}`);
  else if (wallet.state === "ok") items = items.concat(walletToAuto(wallet.data.txs, btcPriceEur));

  items.sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
  return { items, notes };
}
