"use client";

import { COMPANY, TICKER } from "@/lib/digital/content";
import { GlassPanel } from "../ui/GlassPanel";
import { Globe } from "../ui/Globe";
import { useAntwerpTime, useFps } from "../ui/Readouts";

/** Holografische panelen rond het logo: systeemstatus, wereldbol met Antwerpen en de dienstenticker. */
export function StatusPanel() {
  const time = useAntwerpTime();
  const fps = useFps();
  const rows: [string, string][] = [
    ["Neural core", "ONLINE"],
    ["Interface", "HOLOGRAFISCH"],
    ["Beveiliging", "ACTIEF"],
    ["Lokale tijd", time],
    ["Beeld", fps ? `${fps} FPS` : "— FPS"],
  ];
  return (
    <GlassPanel title="Systeemstatus" readout="SYS.01" className="w-[250px]">
      <dl className="space-y-1.5">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-center justify-between gap-3 font-mono text-[11.5px]">
            <dt className="text-dd-muted">{k}</dt>
            <dd className="tabular-nums text-dd-cyan">{v}</dd>
          </div>
        ))}
      </dl>
    </GlassPanel>
  );
}

export function GlobePanel() {
  return (
    <GlassPanel title="Locatie" readout="GEO.02" className="w-[250px]">
      <div className="flex justify-center">
        <Globe lat={COMPANY.lat} lon={COMPANY.lon} size={150} />
      </div>
      <p className="mt-2 text-center font-mono text-[11.5px] text-dd-muted">
        <span className="text-dd-gold">●</span> {COMPANY.city.toUpperCase()} · {COMPANY.lat.toFixed(4)}° N, {COMPANY.lon.toFixed(4)}° O
      </p>
    </GlassPanel>
  );
}

export function Ticker() {
  const items = [...TICKER, ...TICKER];
  return (
    <div className="dd-glass relative overflow-hidden rounded-lg py-2" aria-label={`Diensten: ${TICKER.join(", ")}`}>
      <div aria-hidden="true" className="dd-ticker flex w-max gap-8 whitespace-nowrap font-mono text-[12px] tracking-[0.12em] text-dd-cyan">
        {items.map((t, i) => (
          <span key={i}>
            <span className="text-dd-gold">{"</>"}</span> {t}
          </span>
        ))}
      </div>
    </div>
  );
}
