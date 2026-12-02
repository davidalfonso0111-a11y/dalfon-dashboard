import { Panel } from "@/components/charts/widgets";
import { formatBtc, formatEuro, SATS_PER_BTC } from "@/lib/finance/logic";
import type { BtcWalletResult } from "@/lib/btcwallet/client";

/** Live saldo van je eigen bitcoin-wallet (alleen publieke gegevens). */
export function BtcWalletPanel({ wallet, btcPriceEur }: { wallet: BtcWalletResult; btcPriceEur: number | null }) {
  return (
    <Panel title="Bitcoin-wallet" eyebrow="Live saldo" className="mb-4">
      {wallet.state === "off" ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-5 text-sm text-muted">
          Nog niet gekoppeld. Zet je publieke sleutel (xpub of zpub uit Ledger Live) of je adressen als{" "}
          <span className="font-mono text-text">BTC_WALLET</span> in Vercel en deploy opnieuw. Nooit je 24 woorden.
        </p>
      ) : wallet.state === "error" ? (
        <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 px-4 py-4 text-sm text-bad-text">
          Wallet laden lukte niet: {wallet.detail}
        </p>
      ) : (
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <p className="font-display text-[26px] font-bold tabular-nums">{formatBtc(wallet.data.sats)}</p>
          <p className="text-sm text-muted">
            {btcPriceEur === null ? "koers onbekend" : `≈ ${formatEuro(Math.round((wallet.data.sats / SATS_PER_BTC) * btcPriceEur * 100))}`}
            {" · "}
            {wallet.data.addressCount} {wallet.data.addressCount === 1 ? "gebruikt adres" : "gebruikte adressen"}
          </p>
        </div>
      )}
    </Panel>
  );
}
