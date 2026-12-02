import { Panel } from "@/components/charts/widgets";
import { formatEuro } from "@/lib/finance/logic";
import { formatMoney } from "@/lib/wise/rules";
import type { WiseResult } from "@/lib/wise/client";

const timeFmt = new Intl.DateTimeFormat("nl-BE", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Brussels" });

/** Live Wise-saldo per valuta en per potje, alleen lezen. */
export function WisePanel({ wise }: { wise: WiseResult }) {
  if (wise.state === "off") {
    return (
      <Panel title="Wise" eyebrow="Live saldo" className="mb-4">
        <p className="rounded-xl border border-dashed border-line px-4 py-5 text-sm text-muted">
          Nog niet gekoppeld. Zet een alleen-lezen <span className="font-mono text-text">WISE_API_TOKEN</span> in Vercel
          (project dalfon-dashboard) en deploy opnieuw; dan verschijnt hier je saldo.
        </p>
      </Panel>
    );
  }
  if (wise.state !== "ok") {
    return (
      <Panel title="Wise" eyebrow="Live saldo" className="mb-4">
        <p role="alert" className="rounded-xl border border-bad/40 bg-bad/10 px-4 py-4 text-sm text-bad-text">
          Wise-saldo laden lukte niet: {wise.detail}
        </p>
      </Panel>
    );
  }

  const { balances, totals, fetchedAt } = wise.data;
  const shown = balances.filter((b) => b.amount !== 0 || b.type === "SAVINGS");
  return (
    <Panel
      title="Wise"
      eyebrow="Live saldo"
      className="mb-4"
      action={<span className="text-xs text-faint">bijgewerkt {timeFmt.format(new Date(fetchedAt))}</span>}
    >
      <div className="mb-4 flex flex-wrap items-baseline gap-x-6 gap-y-1">
        <p className="font-display text-[26px] font-bold tabular-nums">{formatEuro(totals.cashCents + totals.savingsCents)}</p>
        <p className="text-sm text-muted">
          {formatEuro(totals.cashCents)} op rekeningen · {formatEuro(totals.savingsCents)} in potjes
        </p>
      </div>
      {shown.length === 0 ? (
        <p className="text-sm text-muted">Er staat nog niets op je Wise-rekening.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((b) => (
            <li key={b.id} className="rounded-xl border border-line bg-raised/60 p-4">
              <p className="truncate text-sm text-muted">
                {b.type === "SAVINGS" ? `Potje${b.name ? `: ${b.name}` : ""}` : `Rekening ${b.currency}`}
              </p>
              <p className="mt-1 font-display text-[20px] font-bold tabular-nums">{formatMoney(b.amount, b.currency)}</p>
              {b.currency !== "EUR" ? (
                <p className="mt-0.5 text-xs text-faint">
                  {b.eurCents === null ? "koers onbekend, telt niet mee" : `≈ ${formatEuro(b.eurCents)}`}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {totals.missingRates.length > 0 ? (
        <p className="mt-3 text-xs text-faint">
          Geen koers voor {totals.missingRates.join(", ")}: die saldi tellen voorlopig niet mee in je vermogen.
        </p>
      ) : null}
    </Panel>
  );
}
