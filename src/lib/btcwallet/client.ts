import "server-only";
import { getAuthorizedUser } from "@/lib/auth";
import { btcWallet } from "@/lib/env";
import {
  TYPES_FOR,
  deriveAddress,
  describeMempoolStatus,
  isBtcAddress,
  parseAddressStats,
  parseHistoricalPrice,
  parseTxList,
  parseWalletConfig,
  readExtendedKey,
  walletDeltas,
  type AddressStats,
  type RawWalletTx,
  type WalletTx,
} from "./rules";

const TIMEOUT_MS = 6000;
const MAX_BYTES = 2_000_000;
/** Saldo en transacties hooguit om de 5 minuten opnieuw ophalen. */
const REVALIDATE_S = 5 * 60;
/** Een oude koers verandert niet meer. */
const PRICE_REVALIDATE_S = 7 * 24 * 60 * 60;
/** BIP44-gaplimiet: stoppen na zoveel ongebruikte adressen op rij. */
const GAP = 20;
const MAX_INDEX = 300;
const MAX_USED = 150;
const MAX_PRICED = 60;
const BATCH = 10;

export type BtcWalletTx = WalletTx & { priceEur: number | null };
export type BtcWallet = { sats: number; txs: BtcWalletTx[]; addressCount: number };
export type BtcWalletResult = { state: "ok"; data: BtcWallet } | { state: "off"; detail: string } | { state: "error"; detail: string };

type Get = { ok: true; json: unknown } | { ok: false; detail: string };

/**
 * Enige plek die met mempool.space praat, en alleen om te LEZEN:
 * - uitsluitend GET naar mempool.space: adres-saldo, adres-transacties en historische koersen
 * - geen body, geen sleutels, redirects worden niet gevolgd
 * - de wallet (adressen of xpub) komt alleen uit de server-omgeving (BTC_WALLET) en gaat nooit naar de browser
 */
async function mempoolGet(path: string, revalidate = REVALIDATE_S): Promise<Get> {
  try {
    const response = await fetch(`https://mempool.space${path}`, {
      method: "GET",
      redirect: "manual",
      next: { revalidate },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { accept: "application/json", "user-agent": "DalfonDashboard-ReadOnly/1.0" },
    });
    if (!response.ok) {
      void response.body?.cancel().catch(() => undefined);
      return { ok: false, detail: describeMempoolStatus(response.status) };
    }
    const text = await response.text();
    if (text.length > MAX_BYTES) return { ok: false, detail: "Antwoord van mempool.space is te groot" };
    return { ok: true, json: JSON.parse(text) };
  } catch {
    return { ok: false, detail: "mempool.space niet bereikbaar" };
  }
}

async function stats(address: string): Promise<AddressStats | null> {
  if (!isBtcAddress(address)) return null;
  const r = await mempoolGet(`/api/address/${address}`);
  return r.ok ? parseAddressStats(r.json) : null;
}

/** Adressen van één sleutel-keten aflopen tot GAP ongebruikte op rij. */
async function scanChain(derive: (i: number) => string, all: Set<string>, used: Map<string, AddressStats>) {
  let unused = 0;
  for (let start = 0; start < MAX_INDEX && unused < GAP; start += BATCH) {
    const addrs = Array.from({ length: BATCH }, (_, k) => derive(start + k));
    addrs.forEach((a) => all.add(a));
    const results = await Promise.all(addrs.map((a) => stats(a)));
    for (let k = 0; k < addrs.length; k++) {
      const s = results[k];
      if (s === null) throw new Error("scan");
      if (s.txCount > 0) {
        used.set(addrs[k], s);
        unused = 0;
      } else unused += 1;
    }
  }
}

async function txsFor(address: string): Promise<RawWalletTx[]> {
  if (!isBtcAddress(address)) return [];
  const r = await mempoolGet(`/api/address/${address}/txs`);
  return r.ok ? (parseTxList(r.json) ?? []) : [];
}

async function priceAt(time: number): Promise<number | null> {
  // Afronden op het uur: minder verschillende vragen, koers verandert binnen het uur weinig.
  const ts = Math.floor(time / 3600) * 3600;
  const r = await mempoolGet(`/api/v1/historical-price?currency=EUR&timestamp=${ts}`, PRICE_REVALIDATE_S);
  return r.ok ? parseHistoricalPrice(r.json) : null;
}

/** Saldo en transacties van je eigen wallet (adressen en/of xpub uit BTC_WALLET). */
export async function loadBtcWallet({ asOwner = false } = {}): Promise<BtcWalletResult> {
  // asOwner: alleen voor het kwartaalbestand van Eunice, na controle van de bot-sleutel (geen login-sessie).
  const viewer = asOwner ? null : await getAuthorizedUser();
  if (!asOwner && !viewer?.isAdmin) return { state: "off", detail: "Alleen voor de beheerder" };
  const config = parseWalletConfig(btcWallet());
  if (!config) return { state: "off", detail: "BTC_WALLET ontbreekt in Vercel" };

  const all = new Set<string>(config.addresses);
  const used = new Map<string, AddressStats>();
  try {
    for (const a of config.addresses) {
      const s = await stats(a);
      if (s === null) return { state: "error", detail: "Saldo van je wallet ophalen lukte niet" };
      if (s.txCount > 0) used.set(a, s);
    }
    for (const x of config.xpubs) {
      const key = readExtendedKey(x);
      if (!key) return { state: "error", detail: "De publieke sleutel in BTC_WALLET is ongeldig" };
      for (const type of TYPES_FOR[x.prefix]) {
        const before = used.size;
        await scanChain((i) => deriveAddress(key, type, 0, i), all, used);
        // Niets ontvangen op dit adrestype: dan is er ook geen wisselgeld.
        if (used.size > before) await scanChain((i) => deriveAddress(key, type, 1, i), all, used);
      }
    }
  } catch {
    return { state: "error", detail: "Saldo van je wallet ophalen lukte niet (mempool.space)" };
  }

  const sats = [...used.values()].reduce((s, v) => s + v.balanceSats, 0);
  const lists = await Promise.all([...used.keys()].slice(0, MAX_USED).map((a) => txsFor(a)));
  const deltas = walletDeltas(lists.flat(), all);
  const priced = await Promise.all(
    deltas.map(async (t, i) => ({
      ...t,
      priceEur: t.time !== null && i < MAX_PRICED ? await priceAt(t.time) : null,
    })),
  );
  return { state: "ok", data: { sats, txs: priced, addressCount: used.size } };
}
