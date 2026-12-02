import { z } from "zod";
import { HDKey } from "@scure/bip32";
import { bech32, createBase58check } from "@scure/base";
import { sha256 } from "@noble/hashes/sha2.js";
import { ripemd160 } from "@noble/hashes/legacy.js";

/**
 * Eigen bitcoin-wallet (bv. Ledger), alleen-lezen. Puur en testbaar: geen netwerk.
 * We gebruiken uitsluitend PUBLIEKE gegevens: adressen of een extended public key (xpub/ypub/zpub).
 * Met een publieke sleutel kan niemand geld uitgeven; het dashboard vraagt nooit om je 24 woorden.
 */

const base58check = createBase58check(sha256);

export type AddressType = "p2wpkh" | "p2sh-p2wpkh" | "p2pkh";
export type ExtendedKey = { key: string; prefix: "xpub" | "ypub" | "zpub" };
export type WalletConfig = { addresses: string[]; xpubs: ExtendedKey[] };

const ADDRESS_RE = /^(bc1[qp][02-9ac-hj-np-z]{38,58}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/;
const XPUB_RE = /^(xpub|ypub|zpub)[1-9A-HJ-NP-Za-km-z]{100,112}$/;

const VERSIONS: Record<ExtendedKey["prefix"], number> = {
  xpub: 0x0488b21e,
  ypub: 0x049d7cb2,
  zpub: 0x04b24746,
};

/** Welke adressoorten bij een sleutel horen. Ledger Live toont voor native segwit ook "xpub". */
export const TYPES_FOR: Record<ExtendedKey["prefix"], AddressType[]> = {
  xpub: ["p2wpkh", "p2pkh"],
  ypub: ["p2sh-p2wpkh"],
  zpub: ["p2wpkh"],
};

export function isBtcAddress(value: string): boolean {
  return ADDRESS_RE.test(value);
}

/** BTC_WALLET: adressen en/of extended public keys, gescheiden door komma's of spaties. Ongeldige stukken worden genegeerd. */
export function parseWalletConfig(raw: string | undefined): WalletConfig | null {
  if (!raw) return null;
  const addresses: string[] = [];
  const xpubs: ExtendedKey[] = [];
  for (const part of raw.split(/[\s,;]+/).map((p) => p.trim()).filter(Boolean).slice(0, 30)) {
    if (XPUB_RE.test(part)) {
      if (xpubs.length < 3) xpubs.push({ key: part, prefix: part.slice(0, 4) as ExtendedKey["prefix"] });
    } else if (ADDRESS_RE.test(part)) {
      const norm = part.startsWith("bc1") ? part.toLowerCase() : part;
      if (!addresses.includes(norm)) addresses.push(norm);
    }
  }
  return addresses.length + xpubs.length > 0 ? { addresses, xpubs } : null;
}

function hash160(data: Uint8Array): Uint8Array {
  return ripemd160(sha256(data));
}

/** Een publieke sleutel → adres van het gegeven type. */
export function pubkeyToAddress(pub: Uint8Array, type: AddressType): string {
  const h = hash160(pub);
  if (type === "p2wpkh") return bech32.encode("bc", [0, ...bech32.toWords(h)]);
  if (type === "p2sh-p2wpkh") {
    const redeem = new Uint8Array([0x00, 0x14, ...h]);
    return base58check.encode(new Uint8Array([0x05, ...hash160(redeem)]));
  }
  return base58check.encode(new Uint8Array([0x00, ...h]));
}

/** Sleutel inlezen (null als hij ongeldig is). */
export function readExtendedKey(x: ExtendedKey): HDKey | null {
  try {
    const k = HDKey.fromExtendedKey(x.key, { private: 0x00000000, public: VERSIONS[x.prefix] });
    return k.privateKey ? null : k;
  } catch {
    return null;
  }
}

/** Adres op pad chain/index (chain 0 = ontvangen, 1 = wisselgeld). */
export function deriveAddress(key: HDKey, type: AddressType, chain: 0 | 1, index: number): string {
  const child = key.deriveChild(chain).deriveChild(index);
  if (!child.publicKey) throw new Error("geen publieke sleutel");
  return pubkeyToAddress(child.publicKey, type);
}

const statsPart = z.object({
  funded_txo_sum: z.number().int().nonnegative(),
  spent_txo_sum: z.number().int().nonnegative(),
  tx_count: z.number().int().nonnegative(),
});
const statsSchema = z.object({ chain_stats: statsPart, mempool_stats: statsPart });

export type AddressStats = { txCount: number; balanceSats: number };

/** Antwoord van mempool.space /api/address/{adres} → aantal transacties en saldo (incl. onbevestigd). */
export function parseAddressStats(json: unknown): AddressStats | null {
  const r = statsSchema.safeParse(json);
  if (!r.success) return null;
  const { chain_stats: c, mempool_stats: m } = r.data;
  return {
    txCount: c.tx_count + m.tx_count,
    balanceSats: c.funded_txo_sum - c.spent_txo_sum + m.funded_txo_sum - m.spent_txo_sum,
  };
}

const txSchema = z.object({
  txid: z.string().regex(/^[0-9a-f]{64}$/),
  status: z.object({ confirmed: z.boolean(), block_time: z.number().int().optional() }),
  vin: z.array(
    z.object({
      prevout: z.object({ scriptpubkey_address: z.string().optional(), value: z.number().int() }).nullish(),
    }),
  ),
  vout: z.array(z.object({ scriptpubkey_address: z.string().optional(), value: z.number().int() })),
});

export type RawWalletTx = { txid: string; confirmed: boolean; time: number | null; ins: { addr?: string; value: number }[]; outs: { addr?: string; value: number }[] };

/** Antwoord van /api/address/{adres}/txs → transacties (kapotte overgeslagen). */
export function parseTxList(json: unknown): RawWalletTx[] | null {
  if (!Array.isArray(json)) return null;
  return json.slice(0, 100).flatMap((item) => {
    const r = txSchema.safeParse(item);
    if (!r.success) return [];
    const t = r.data;
    return [
      {
        txid: t.txid,
        confirmed: t.status.confirmed,
        time: t.status.block_time ?? null,
        ins: t.vin.map((v) => ({ addr: v.prevout?.scriptpubkey_address, value: v.prevout?.value ?? 0 })),
        outs: t.vout.map((v) => ({ addr: v.scriptpubkey_address, value: v.value })),
      },
    ];
  });
}

export type WalletTx = { txid: string; time: number | null; deltaSats: number };

/**
 * Netto effect van elke transactie op JOUW wallet: wat naar je adressen ging min wat eraf kwam.
 * Interne verschuivingen (wisselgeld naar je eigen adres) vallen zo weg. Nieuwste eerst.
 */
export function walletDeltas(txs: RawWalletTx[], own: Set<string>): WalletTx[] {
  const byId = new Map<string, RawWalletTx>();
  for (const t of txs) byId.set(t.txid, t);
  const out: WalletTx[] = [];
  for (const t of byId.values()) {
    const received = t.outs.reduce((s, o) => s + (o.addr && own.has(o.addr) ? o.value : 0), 0);
    const sent = t.ins.reduce((s, i) => s + (i.addr && own.has(i.addr) ? i.value : 0), 0);
    const delta = received - sent;
    if (delta !== 0) out.push({ txid: t.txid, time: t.time, deltaSats: delta });
  }
  // Onbevestigd (geen tijd) bovenaan, daarna nieuwste eerst.
  return out.sort((a, b) => (b.time ?? Number.MAX_SAFE_INTEGER) - (a.time ?? Number.MAX_SAFE_INTEGER));
}

const priceSchema = z.object({ prices: z.array(z.object({ EUR: z.number().positive().finite() })).min(1) });

/** Antwoord van /api/v1/historical-price → BTC-koers in euro op dat moment, of null. */
export function parseHistoricalPrice(json: unknown): number | null {
  const r = priceSchema.safeParse(json);
  if (!r.success) return null;
  const eur = r.data.prices[0].EUR;
  return eur >= 100 && eur <= 100_000_000 ? eur : null;
}

/** Foutmelding voor de gebruiker bij een HTTP-status van mempool.space. */
export function describeMempoolStatus(status: number): string {
  if (status === 429) return "Even te veel vragen aan mempool.space, probeer het straks opnieuw.";
  if (status === 400 || status === 404) return "Een adres in BTC_WALLET wordt niet herkend.";
  return "mempool.space antwoordt niet zoals verwacht.";
}
