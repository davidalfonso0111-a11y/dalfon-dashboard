"use client";

import { useId, useState } from "react";
import { cx } from "@/components/ui";
import { formatShort, formatValue, niceMax, type ValueKind } from "./format";
import { useChartWidth } from "./use-width";

export type Series = { key: string; label: string; /** Tailwind fill-klasse, bv. fill-chart-1 */ fill: string; dot: string };
export type StackRow = { label: string; long?: string; values: Record<string, number> };

/**
 * Gestapelde staven (alleen positieve waarden), met legende en een tooltip per staaf.
 * Volgorde van de reeksen ligt vast; kleur hoort bij de reeks, nooit bij de rang.
 */
export function StackedBarChart({
  series,
  rows,
  kind,
  label,
  height = 200,
}: {
  series: Series[];
  rows: StackRow[];
  kind: ValueKind;
  label: string;
  height?: number;
}) {
  const id = useId();
  const [active, setActive] = useState<number | null>(null);
  const totals = rows.map((r) => series.reduce((s, x) => s + Math.max(0, r.values[x.key] ?? 0), 0));
  const max = niceMax(Math.max(0, ...totals));
  const { ref, width: W } = useChartWidth<HTMLElement>();
  const H = height;
  const padL = 52;
  const padB = 22;
  const plotH = H - padB - 8;
  const y = (v: number) => 8 + ((max - v) / max) * plotH;
  const slot = (W - padL) / Math.max(1, rows.length);
  const barW = Math.max(4, Math.min(40, slot * 0.62));
  const every = Math.ceil(rows.length / Math.max(3, Math.floor(W / 80)));
  const current = active === null ? null : rows[active];

  return (
    <figure ref={ref} className="relative" aria-labelledby={`${id}-cap`}>
      <figcaption id={`${id}-cap`} className="sr-only">
        {label}
      </figcaption>
      <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Legende">
        {series.map((s) => (
          <li key={s.key} className="flex items-center gap-1.5">
            <span className={cx("h-2.5 w-2.5 rounded-sm", s.dot)} aria-hidden="true" />
            {s.label}
          </li>
        ))}
      </ul>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} className="block overflow-visible" role="img" aria-label={label}>
        {[max, max / 2, 0].map((t) => (
          <g key={t}>
            <line x1={padL} x2={W} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1}  />
            <text x={padL - 8} y={y(t)} dy="0.32em" textAnchor="end" className="fill-faint text-[11px]">
              {formatShort(t, kind)}
            </text>
          </g>
        ))}
        {rows.map((r, i) => {
          const x = padL + i * slot + (slot - barW) / 2;
          let acc = 0;
          const parts = series
            .map((s) => ({ s, v: Math.max(0, r.values[s.key] ?? 0) }))
            .filter((p) => p.v > 0);
          return (
            <g key={i} className={cx("transition-opacity", active !== null && active !== i && "opacity-45")}>
              {parts.map(({ s, v }, j) => {
                const top = y(acc + v);
                const h = y(acc) - top;
                acc += v;
                const isTop = j === parts.length - 1;
                // 2px tussenruimte tussen segmenten in de kleur van het paneel.
                return (
                  <rect
                    key={s.key}
                    x={x}
                    y={top}
                    width={barW}
                    height={Math.max(1, h - (isTop ? 0 : 2))}
                    rx={isTop ? Math.min(4, barW / 2) : 0}
                    className={s.fill}
                  />
                );
              })}
              <rect
                x={padL + i * slot}
                y={0}
                width={slot}
                height={H - padB}
                fill="transparent"
                tabIndex={0}
                aria-label={`${r.long ?? r.label}: ${formatValue(totals[i], kind)}`}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                className="outline-none"
              />
              {i % every === 0 ? (
                <text x={padL + i * slot + slot / 2} y={H - 4} textAnchor="middle" className="fill-faint text-[11px]">
                  {r.label}
                </text>
              ) : null}
            </g>
          );
        })}
      </svg>
      {current && active !== null ? (
        <div
          role="status"
          className="pointer-events-none absolute top-8 z-10 min-w-40 -translate-x-1/2 rounded-[10px] border border-white/10 bg-[#0b1020] px-3 py-2 text-xs text-[#f1f5f9] shadow-[0_12px_30px_-10px_rgb(0_0_0/0.6)]"
          style={{ left: `${Math.min(85, Math.max(15, ((padL + active * slot + slot / 2) / W) * 100))}%` }}
        >
          <p className="mb-1 font-medium capitalize text-white">{current.long ?? current.label}</p>
          {series.map((s) => (
            <p key={s.key} className="flex items-center justify-between gap-3 tabular-nums">
              <span className="flex items-center gap-1.5 text-[#94a3b8]">
                <span className={cx("h-2 w-2 rounded-sm", s.dot)} aria-hidden="true" />
                {s.label}
              </span>
              <span className="text-white">{formatValue(current.values[s.key] ?? 0, kind)}</span>
            </p>
          ))}
          <p className="mt-1 flex justify-between border-t border-white/10 pt-1 font-semibold tabular-nums text-white">
            <span>Totaal</span>
            <span>{formatValue(totals[active], kind)}</span>
          </p>
        </div>
      ) : null}
      <details className="mt-2 text-xs text-faint">
        <summary className="cursor-pointer hover:text-text">Als tabel</summary>
        <div className="overflow-x-auto">
          <table className="mt-2 w-full min-w-[420px] text-left tabular-nums">
            <thead>
              <tr className="text-muted">
                <th className="py-1 pr-3 font-medium"> </th>
                {series.map((s) => (
                  <th key={s.key} className="py-1 pr-3 text-right font-medium">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r, i) => (
                <tr key={i}>
                  <td className="py-1 pr-3 capitalize text-muted">{r.long ?? r.label}</td>
                  {series.map((s) => (
                    <td key={s.key} className="py-1 pr-3 text-right text-text">
                      {formatValue(r.values[s.key] ?? 0, kind)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
