"use client";

import { COMPANY } from "@/lib/digital/content";
import { useSite } from "@/lib/digital/i18n/useSite";
import { useDD } from "@/lib/digital/store";
import { GlassPanel } from "../ui/GlassPanel";
import { Globe } from "../ui/Globe";
import { useAntwerpTime, useCoreTelemetry, useFps } from "../ui/Readouts";

/** Holografische panelen: de echte meetwaarden van de 3D-kern, wereldbol met Antwerpen en de dienstenticker. */
export function StatusPanel() {
  const { ui } = useSite();
  const t = ui.hud;
  const time = useAntwerpTime(ui.locale);
  const fps = useFps();
  const core = useCoreTelemetry();
  const webgl = useDD((s) => s.webgl);
  const model: [string, string][] = [
    [t.xw, core.xw],
    [t.zw, core.zw],
    [t.armor, core.aperture],
  ];
  const rows: [string, string][] = [
    // Zonder WebGL is er geen 3D-model en dus niets te meten.
    ...(webgl === false ? [] : model),
    [t.time, time],
    [t.frame, fps ? `${fps} FPS` : "— FPS"],
  ];
  return (
    <GlassPanel title={webgl === false ? t.live : t.core} readout={webgl === false ? "SYS" : t.cell} className="w-[232px]">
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
  const t = useSite().ui.hud;
  return (
    <GlassPanel title={t.location} readout="BE" className="w-[232px]">
      <div className="flex justify-center">
        <Globe lat={COMPANY.lat} lon={COMPANY.lon} size={124} />
      </div>
      <p className="mt-2 text-center font-mono text-[11.5px] text-dd-muted">
        <span className="text-dd-gold">●</span> {t.city.toUpperCase()} · {COMPANY.lat.toFixed(4)}° N, {COMPANY.lon.toFixed(4)}° E
      </p>
    </GlassPanel>
  );
}

export function Ticker() {
  const { ui } = useSite();
  const { ticker } = ui.hud;
  const items = [...ticker, ...ticker];
  return (
    <div className="dd-glass relative overflow-hidden rounded-lg py-2" aria-label={`${ui.nav.services}: ${ticker.join(", ")}`}>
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
