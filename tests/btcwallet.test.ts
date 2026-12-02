import { describe, expect, it } from "vitest";
import {
  deriveAddress,
  parseAddressStats,
  parseHistoricalPrice,
  parseTxList,
  parseWalletConfig,
  pubkeyToAddress,
  readExtendedKey,
  walletDeltas,
} from "@/lib/btcwallet/rules";
import { walletToAuto } from "@/lib/finance/auto";

// BIP84-testvector (publiek, uit de specificatie).
const ZPUB = "zpub6rFR7y4Q2AijBEqTUquhVz398htDFrtymD9xYYfG1m4wAcvPhXNfE3EfH1r1ADqtfSdVCToUG868RvUUkgDKf31mGDtKsAYz2oz2AGutZYs";

describe("wallet: instellingen", () => {
  it("leest adressen en een publieke sleutel, en negeert de rest", () => {
    const c = parseWalletConfig(`${ZPUB}, bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu  1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2 onzin`)!;
    expect(c.xpubs).toEqual([{ key: ZPUB, prefix: "zpub" }]);
    expect(c.addresses).toEqual(["bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu", "1BvBMSEYstWetqTFn5Au4m4GFg7xJaNVN2"]);
    expect(parseWalletConfig("")).toBeNull();
    expect(parseWalletConfig("abandon abandon abandon")).toBeNull();
  });
});

describe("wallet: adressen afleiden", () => {
  it("geeft dezelfde adressen als de BIP84-specificatie", () => {
    const key = readExtendedKey({ key: ZPUB, prefix: "zpub" })!;
    expect(deriveAddress(key, "p2wpkh", 0, 0)).toBe("bc1qcr8te4kr609gcawutmrza0j4xv80jy8z306fyu");
    expect(deriveAddress(key, "p2wpkh", 0, 1)).toBe("bc1qnjg0jd8228aq7egyzacy8cys3knf9xvrerkf9g");
    expect(deriveAddress(key, "p2wpkh", 1, 0)).toBe("bc1q8c6fshw2dlwun7ekn9qwf37cu2rn755upcp6el");
  });

  it("maakt ook legacy- en nested-segwitadressen", () => {
    const pub = Uint8Array.from(Buffer.from("0330d54fd0dd420a6e5f8d3624f5f3482cae350f79d5f0753bf5beef9c2d91af3c", "hex"));
    expect(pubkeyToAddress(pub, "p2pkh")).toMatch(/^1/);
    expect(pubkeyToAddress(pub, "p2sh-p2wpkh")).toMatch(/^3/);
    expect(readExtendedKey({ key: "zpub" + "1".repeat(107), prefix: "zpub" })).toBeNull();
  });
});

describe("wallet: saldo en transacties", () => {
  it("telt saldo inclusief onbevestigd", () => {
    expect(
      parseAddressStats({
        chain_stats: { funded_txo_sum: 150_000, spent_txo_sum: 50_000, tx_count: 3 },
        mempool_stats: { funded_txo_sum: 10_000, spent_txo_sum: 0, tx_count: 1 },
      }),
    ).toEqual({ txCount: 4, balanceSats: 110_000 });
    expect(parseAddressStats({})).toBeNull();
  });

  it("berekent per transactie het netto effect op je eigen adressen (wisselgeld valt weg)", () => {
    const own = new Set(["A", "B"]);
    const tx = (txid: string, time: number | null, ins: [string, number][], outs: [string, number][]) => ({
      txid: txid.padEnd(64, "0"),
      status: time === null ? { confirmed: false } : { confirmed: true, block_time: time },
      vin: ins.map(([a, v]) => ({ prevout: { scriptpubkey_address: a, value: v } })),
      vout: outs.map(([a, v]) => ({ scriptpubkey_address: a, value: v })),
    });
    const list = parseTxList([
      tx("a", 1_700_000_000, [["X", 60_000]], [["A", 50_000], ["X", 9_000]]),
      tx("b", 1_700_100_000, [["A", 50_000]], [["Y", 20_000], ["B", 29_000]]),
      tx("c", null, [["Z", 5_000]], [["B", 4_000]]),
      tx("d", 1_700_200_000, [["A", 1_000]], [["B", 1_000]]),
      { kapot: true },
    ])!;
    // Dubbel opgehaald via twee adressen: telt één keer.
    const d = walletDeltas([...list, ...list], own);
    expect(d.map((t) => [t.txid[0], t.deltaSats])).toEqual([
      ["c", 4_000],
      ["b", -21_000],
      ["a", 50_000],
    ]);
    const auto = walletToAuto(d.map((t) => ({ ...t, priceEur: t.txid[0] === "a" ? 50_000 : null })), 80_000);
    expect(auto.map((a) => a.eurCents)).toEqual([320, -1_680, 2_500]);
    expect(auto[0].title).toBe("BTC ontvangen (onbevestigd)");
    expect(auto[1].title).toBe("BTC verzonden");
  });

  it("leest een historische koers", () => {
    expect(parseHistoricalPrice({ prices: [{ time: 1, EUR: 61_234.5 }], exchangeRates: {} })).toBe(61_234.5);
    expect(parseHistoricalPrice({ prices: [] })).toBeNull();
    expect(parseHistoricalPrice({ prices: [{ EUR: 1 }] })).toBeNull();
  });
});
