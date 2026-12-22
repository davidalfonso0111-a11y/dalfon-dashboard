"use client";

import { useId, useState } from "react";
import { asBreedte, formatValue, type ValueKind } from "./format";
import { useVloeit } from "./glas3d";
import { useChartWidth } from "./use-width";
import type { BarDatum } from "./bar-chart";

/** Gevuld verloop met diepte: groen boven nul, rood eronder. Hover of aanraken toont de exacte waarde. */
export function AreaChart({ data, kind, label, height = 220 }: { data: BarDatum[]; kind: ValueKind; label: string; height?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [active, setActive] = useState<number | null>(null);
  const { ref, width: W } = useChartWidth<HTMLElement>();
  const v = useVloeit(data.map((d) => d.value));
  const n = data.length;
  const max = Math.max(0, ...data.map((d) => d.value));
  const min = Math.min(0, ...data.map((d) => d.value));
  const span = max - min || 1;
  const H = height;
  const smal = W < 400;
  const ticks = [max, 0, min].filter((t, i, a) => a.indexOf(t) === i);
  const padL = smal ? 2 : asBreedte(ticks, kind);
  const plotB = H - 26;
  const y = (x: number) => 20 + ((max - x) / span) * (plotB - 20);
  const x = (i: number) => padL + 4 + (n > 1 ? (i / (n - 1)) * (W - padL - 16) : (W - padL) / 2);
  const lijn = v.map((w, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(w).toFixed(1)}`).join("");
  const nul = `${((y(0) / H) * 100).toFixed(2)}%`;
  const every = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - padL) / 80))));
  const zoek = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    setActive(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left - padL - 4) / Math.max(1, W - padL - 16)) * (n - 1)))));
  };
  if (!n) return null;
  const k = active !== null && active < n ? active : null;
  const punt = k ?? n - 1;
  return (
    <figure ref={ref} className="relative" data-geen-rol>
      <figcaption className="sr-only">{label}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="block touch-pan-y overflow-visible" role="img" aria-label={`${label}, eindstand ${formatValue(data[n - 1].value, kind)}`} onPointerMove={zoek} onPointerDown={zoek} onPointerLeave={() => setActive(null)}>
        <defs>
          <linearGradient id={`${id}v`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={H}>
            <stop offset="0" stopColor="var(--color-ok)" stopOpacity=".62" />
            <stop offset={nul} stopColor="var(--color-ok)" stopOpacity=".12" />
            <stop offset={nul} stopColor="var(--color-bad)" stopOpacity=".12" />
            <stop offset="1" stopColor="var(--color-bad)" stopOpacity=".62" />
          </linearGradient>
          <linearGradient id={`${id}l`} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={H}>
            <stop offset={nul} stopColor="var(--color-ok)" />
            <stop offset={nul} stopColor="var(--color-bad)" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className={t === 0 ? "stroke-line-strong" : "stroke-line"} />
            <text x={smal ? 2 : padL - 8} y={y(t) + (smal ? -5 : 4)} textAnchor={smal ? "start" : "end"} className="fill-faint text-[11px]">{formatValue(t, kind)}</text>
          </g>
        ))}
        <g className="an-lijn">
        <path d={`${lijn}L${x(n - 1)} ${y(0)}L${x(0)} ${y(0)}Z`} fill={`url(#${id}v)`} />
        {[5, 4, 3, 2, 1].map((q) => (
          <path key={q} d={lijn} fill="none" stroke={`url(#${id}l)`} strokeWidth={2} strokeLinejoin="round" opacity={0.32 - q * 0.05} transform={`translate(${q * 1.3} ${-q * 1.1})`} />
        ))}
        <path d={lijn} fill="none" stroke={`url(#${id}l)`} strokeWidth={2.6} strokeLinejoin="round" />
        {n > 1 ? <path d={lijn} pathLength={100} className="an-licht" strokeWidth={2.2} /> : null}
        </g>
        {k !== null ? <line x1={x(k)} x2={x(k)} y1={8} y2={plotB} className="stroke-line-strong" /> : null}
        <circle cx={x(punt)} cy={y(v[punt])} r={5} className="an-stip" fill="#fff" stroke={data[punt].value >= 0 ? "var(--color-ok)" : "var(--color-bad)"} strokeWidth={2.5} />
        {data.map((d, i) => (i % every === 0 ? <text key={i} x={x(i)} y={H - 4} textAnchor={i === 0 ? "start" : "middle"} className="fill-faint text-[11px]">{d.label}</text> : null))}
      </svg>
      {k !== null ? (
        <div role="status" className="pointer-events-none absolute top-0 z-10 whitespace-nowrap rounded-[10px] border border-white/10 bg-[#0b1020] px-3 py-2 text-xs text-[#f1f5f9] shadow-[0_12px_30px_-10px_rgb(0_0_0/0.6)]" style={x(k) > W / 2 ? { right: W - x(k) + 12 } : { left: x(k) + 12 }}>
          <p className="text-[#94a3b8]">{data[k].long ?? data[k].label}</p>
          <p className="font-display text-sm font-bold tabular-nums text-white">{formatValue(data[k].value, kind)}</p>
        </div>
      ) : null}
    </figure>
  );
}
