/**
 * Automatische geldstromen (Wise-transacties en crypto-wijzigingen) naast wat je zelf in de
 * Boekhouding zet. Puur en testbaar: geen netwerk, geen database.
 *
 * Wens David (2026-12-02): de Boekhouding telt niet mee in je vermogen. Wise en crypto komen er
 * automatisch in; je eigen regels dienen om te vergelijken of alles klopt.
 */
import { todayISO } from "@/lib/dates";
import { SATS_PER_BTC, formatBtc } from "./logic";
import { formatMoney, monthsBetween, type WiseTransactionEur } from "@/lib/wise/rules";

export type CryptoChange = {
  id: string;
  holding_name: string;
  delta_sats: number;
  price_eur: number | null;
  is_start: boolean;
  changed_at: string;
};

export type AutoOrigin = "wise" | "crypto";

export const AUTO_ORIGIN_LABEL: Record<AutoOrigin, string> = { wise: "Wise", crypto: "Crypto" };

export type AutoItem = {
  id: string;
  /** YYYY-MM-DD (Belgische tijd). */
  date: string;
  title: string;
  origin: AutoOrigin;
  /** Positief = binnen, negatief = buiten. */
  sign: 1 | -1;
  /** Bedrag zoals het binnenkwam, bv. "US$ 1.450,00" of "0,01 BTC" (zonder teken). */
  native: string;
  /** Waarde in eurocent (met teken); null als de koers ontbreekt. */
  eurCents: number | null;
  /** Waarde is omgerekend (vreemde munt of BTC): tonen met ≈. */
  approx: boolean;
};

export function wiseToAuto(list: WiseTransactionEur[]): AutoItem[] {
  return list.map((t) => ({
    id: `wise-${t.id}`,
    date: t.date,
    title: t.title,
    origin: "wise",
    sign: t.amount >= 0 ? 1 : -1,
    native: formatMoney(Math.abs(t.amount), t.currency),
    eurCents: t.eurCents,
    approx: t.currency !== "EUR",
  }));
}

/**
 * Crypto-wijzigingen → regels. Het beginsaldo telt niet als inkomst.
 * Waarde = koers op het moment van de wijziging, anders de koers van nu.
 */
export function cryptoToAuto(changes: CryptoChange[], btcPriceNow: number | null): AutoItem[] {
  return changes
    .filter((c) => !c.is_start && c.delta_sats !== 0)
    .map((c) => {
      const price = c.price_eur ?? btcPriceNow;
      const sign: 1 | -1 = c.delta_sats > 0 ? 1 : -1;
      return {
        id: `crypto-${c.id}`,
        date: todayISO(new Date(c.changed_at)),
        title: `${sign > 0 ? "BTC erbij" : "BTC eraf"}: ${c.holding_name}`,
        origin: "crypto" as const,
        sign,
        native: formatBtc(Math.abs(c.delta_sats)),
        eurCents: price === null ? null : Math.round((c.delta_sats / SATS_PER_BTC) * price * 100),
        approx: true,
      };
    });
}

/** Transacties van je eigen wallet → regels (koers van toen, anders die van nu). */
export function walletToAuto(
  txs: { txid: string; time: number | null; deltaSats: number; priceEur: number | null }[],
  btcPriceNow: number | null,
): AutoItem[] {
  return txs.map((t) => {
    const price = t.priceEur ?? btcPriceNow;
    const sign: 1 | -1 = t.deltaSats > 0 ? 1 : -1;
    return {
      id: `wallet-${t.txid}`,
      date: todayISO(t.time === null ? new Date() : new Date(t.time * 1000)),
      title: `${sign > 0 ? "BTC ontvangen" : "BTC verzonden"}${t.time === null ? " (onbevestigd)" : ""}`,
      origin: "crypto" as const,
      sign,
      native: formatBtc(Math.abs(t.deltaSats)),
      eurCents: price === null ? null : Math.round((t.deltaSats / SATS_PER_BTC) * price * 100),
      approx: true,
    };
  });
}

export type CompareRow = {
  month: string;
  autoIncome: number;
  autoExpenses: number;
  autoNet: number;
  autoCount: number;
  manualIncome: number;
  manualExpenses: number;
  manualNet: number;
  manualCount: number;
  /** Zelf ingegeven min automatisch (0 = klopt). */
  diff: number;
};

/** Per maand automatisch (Wise + crypto) naast zelf ingegeven, ook lege maanden, nieuwste eerst. */
export function compareByMonth(
  auto: AutoItem[],
  manual: { date: string; cents: number }[],
  from: string,
  to: string,
): CompareRow[] {
  return monthsBetween(from, to)
    .map((month) => {
      const row: CompareRow = {
        month,
        autoIncome: 0,
        autoExpenses: 0,
        autoNet: 0,
        autoCount: 0,
        manualIncome: 0,
        manualExpenses: 0,
        manualNet: 0,
        manualCount: 0,
        diff: 0,
      };
      for (const a of auto) {
        if (a.eurCents === null || a.date.slice(0, 7) !== month) continue;
        row.autoCount += 1;
        if (a.eurCents > 0) row.autoIncome += a.eurCents;
        else row.autoExpenses += a.eurCents;
      }
      for (const m of manual) {
        if (m.date.slice(0, 7) !== month) continue;
        row.manualCount += 1;
        if (m.cents > 0) row.manualIncome += m.cents;
        else row.manualExpenses += m.cents;
      }
      row.autoNet = row.autoIncome + row.autoExpenses;
      row.manualNet = row.manualIncome + row.manualExpenses;
      row.diff = row.manualNet - row.autoNet;
      return row;
    })
    .reverse();
}

/** Kleine verschillen (afronding, koersen) tellen als "klopt": hooguit € 1 of 1%. */
export function diffIsOk(row: Pick<CompareRow, "diff" | "autoNet">): boolean {
  return Math.abs(row.diff) <= Math.max(100, Math.round(Math.abs(row.autoNet) * 0.01));
}
