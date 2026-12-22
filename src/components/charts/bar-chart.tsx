"use client";

import { useId, useState } from "react";
import { cx } from "@/components/ui";
import { asBreedte, formatValue, niceMax, type ValueKind } from "./format";
import { Blok, GlasDefs, diepte, useVloeit } from "./glas3d";
import { useChartWidth } from "./use-width";

export type BarDatum = { label: string; value: number; /** Uitgebreid label voor de tooltip. */ long?: string };

/**
 * Staafdiagram met één reeks (de titel noemt de reeks, dus geen legende).
 * Negatieve waarden gaan onder de nullijn. Hover of focus toont de exacte waarde.
 */
export function BarChart({
  data,
  kind,
  height = 220,
  label,
  tone = "accent",
}: {
  data: BarDatum[];
  kind: ValueKind;
  height?: number;
  /** Toegankelijke naam van de grafiek. */
  label: string;
  /** accent = één kleur; signed = groen boven nul, rood eronder. */
  tone?: "accent" | "signed";
}) {
  const id = useId();
  const gid = id.replace(/[^a-zA-Z0-9]/g, "");
  const [active, setActive] = useState<number | null>(null);
  const max = niceMax(Math.max(0, ...data.map((d) => d.value)));
  const minRaw = Math.min(0, ...data.map((d) => d.value));
  const min = minRaw < 0 ? -niceMax(-minRaw) : 0;
  const span = max - min || 1;
  const { ref, width: W } = useChartWidth<HTMLElement>();
  const H = height;
  const padB = 22;
  const plotH = H - padB - 18;
  const y = (v: number) => 18 + ((max - v) / span) * plotH;
  const zero = y(0);
  const ticks = min < 0 ? [max, 0, min] : [max, max / 2, 0];
  // smal scherm: bedragen boven de lijn, zodat de staven de volle breedte houden
  const smal = W < 400;
  const padL = smal ? 2 : asBreedte(ticks, kind);
  const slot = (W - padL) / Math.max(1, data.length);
  const barW = Math.max(3, Math.min(34, slot * 0.58));
  const hoogte = useVloeit(data.map((d) => d.value));
  const every = Math.ceil(data.length / Math.max(3, Math.floor(W / 80)));
  const current = active === null ? null : data[active];

  return (
    <figure ref={ref} className="relative" data-geen-rol aria-labelledby={`${id}-cap`}>
      <figcaption id={`${id}-cap`} className="sr-only">
        {label}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="block overflow-visible" role="img" aria-label={label}>
        <GlasDefs id={gid} />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1}  />
            {smal && t !== max ? null : (
            <text x={smal ? 2 : padL - 8} y={y(t) + (smal ? -5 : 4)} textAnchor={smal ? "start" : "end"} className="fill-faint text-[11px]">
              {formatValue(t, kind)}
            </text>
            )}
          </g>
        ))}
        {data.map((d, i) => {
          const nu = hoogte[i];
          const x = padL + i * slot + (slot - barW - diepte(barW)) / 2;
          const top = nu >= 0 ? y(nu) : zero;
          const h = Math.max(d.value === 0 ? 0 : 2, Math.abs(y(nu) - zero));
          const fill =
            tone === "signed" ? (d.value >= 0 ? "fill-ok" : "fill-bad") : "fill-accent";
          return (
            <g key={i}>
              <g className={cx(active !== null && active !== i && "opacity-45", "transition-opacity")}>
                <Blok id={gid} x={x} y={top} w={barW} h={h} fill={fill} neer={d.value < 0} nr={i} />
              </g>
              {/* Groter raakvlak dan de staaf zelf. */}
              <rect
                x={padL + i * slot}
                y={0}
                width={slot}
                height={H - padB}
                fill="transparent"
                tabIndex={0}
                aria-label={`${d.long ?? d.label}: ${formatValue(d.value, kind)}`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="cursor-default outline-none"
              />
              {i % every === 0 ? (
                <text x={padL + i * slot + slot / 2} y={H - 4} textAnchor="middle" className="fill-faint text-[11px]">
                  {d.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {current && active !== null ? (
        <div
          role="status"
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-[10px] border border-white/10 bg-[#0b1020] px-3 py-2 text-xs text-[#f1f5f9] shadow-[0_12px_30px_-10px_rgb(0_0_0/0.6)]"
          style={{ left: `${((padL + active * slot + slot / 2) / W) * 100}%` }}
        >
          <p className="text-[#94a3b8]">{current.long ?? current.label}</p>
          <p className="font-display text-sm font-semibold tabular-nums text-white">{formatValue(current.value, kind)}</p>
        </div>
      ) : null}
      <details className="mt-2 text-xs text-faint">
        <summary className="cursor-pointer hover:text-text">Als tabel</summary>
        <table className="mt-2 w-full text-left tabular-nums">
          <tbody className="divide-y divide-line">
            {data.map((d, i) => (
              <tr key={i}>
                <td className="py-1 pr-3 text-muted">{d.long ?? d.label}</td>
                <td className="py-1 text-right text-text">{formatValue(d.value, kind)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
