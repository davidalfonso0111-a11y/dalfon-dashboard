import { AreaChart } from "@/components/charts/area-chart";
import { BarChart } from "@/components/charts/bar-chart";
import { Ring } from "@/components/charts/glas3d";
import { Panel } from "@/components/charts/widgets";
import { opgeteld, perDag, perUur, perWeekdag, telUitkomsten } from "@/lib/trading/charts";
import { totalsByDay, type Trade } from "@/lib/trading/logic";

/** Ring met de uitkomsten van je trades. */
export function UitkomstenRing({ trades }: { trades: Trade[] }) {
  const n = telUitkomsten(trades);
  return (
    <Ring
      label="Uitkomsten"
      delen={[
        { key: "tp", label: "TP", value: n.tp, display: String(n.tp), fill: "fill-ok", dot: "bg-ok" },
        { key: "be", label: "BE", value: n.be, display: String(n.be), fill: "fill-faint", dot: "bg-faint" },
        { key: "sl", label: "SL", value: n.sl, display: String(n.sl), fill: "fill-bad", dot: "bg-bad" },
      ]}
    />
  );
}

/** Grafieken onder de kalender: verloop, resultaat per dag, uitkomsten, per weekdag en per uur. */
export function TradingCharts({ trades }: { trades: Trade[] }) {
  if (trades.length === 0) return null;
  const dagen = perDag(totalsByDay(trades));
  const uren = perUur(trades);
  return (
    <div className="mt-6 grid gap-4 lg:grid-cols-2">
      <Panel title="Verloop deze maand" className="lg:col-span-2">
        <AreaChart label="Opgeteld resultaat per dag" kind="usd" height={250} data={opgeteld(dagen)} />
      </Panel>
      <Panel title="Resultaat per dag">
        <BarChart label="Resultaat per dag" kind="usd" tone="signed" data={dagen} />
      </Panel>
      <Panel title="Uitkomsten">
        <UitkomstenRing trades={trades} />
      </Panel>
      <Panel title="Per weekdag" className={uren.length === 0 ? "lg:col-span-2" : undefined}>
        <BarChart label="Resultaat per weekdag" kind="usd" tone="signed" data={perWeekdag(trades)} />
      </Panel>
      {uren.length > 0 ? (
        <Panel title="Per uur van instap">
          <BarChart label="Resultaat per uur van instap" kind="usd" tone="signed" data={uren} />
        </Panel>
      ) : null}
    </div>
  );
}
