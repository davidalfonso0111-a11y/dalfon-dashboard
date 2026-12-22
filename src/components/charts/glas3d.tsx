"use client";

import { useEffect, useRef, useState } from "react";
import { cx } from "@/components/ui";

/** Getallen die vloeiend naar hun nieuwe stand bewegen, zodat grafieken groeien in plaats van verspringen. */
export function useVloeit(doel: number[], duur = 900): number[] {
  const [toon, setToon] = useState<number[]>(() => doel.map(() => 0));
  const nu = useRef<number[]>([]);
  const sleutel = doel.join(",");
  useEffect(() => {
    const eind = sleutel === "" ? [] : sleutel.split(",").map(Number);
    const van = eind.map((_, i) => nu.current[i] ?? 0);
    const start = performance.now();
    const stil = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const stap = (t: number) => {
      const p = stil ? 1 : Math.min(1, Math.max(0, (t - start) / duur));
      const e = 1 - (1 - p) ** 4;
      nu.current = eind.map((d, i) => van[i] + (d - van[i]) * e);
      setToon(nu.current);
      if (p < 1) raf = requestAnimationFrame(stap);
    };
    raf = requestAnimationFrame(stap);
    return () => cancelAnimationFrame(raf);
  }, [sleutel, duur]);
  return doel.map((_, i) => toon[i] ?? 0);
}

/** Verlopen die elke gevulde glasvorm deelt. Eén keer per grafiek in <defs>. */
export function GlasDefs({ id }: { id: string }) {
  return (
    <defs>
      <linearGradient id={`${id}-glans`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fff" stopOpacity=".34" />
        <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        <stop offset="1" stopColor="#00081c" stopOpacity=".34" />
      </linearGradient>
    </defs>
  );
}

/** Diepte van een staaf: smalle staven blijven plat, anders worden ze rommelig. */
export const diepte = (breedte: number) => (breedte > 9 ? Math.min(9, breedte * 0.3) : 0);

/** Eén glazen blok met voorkant, zijkant en bovenkant. `fill` is een Tailwind fill-klasse. */
export function Blok({
  id,
  x,
  y,
  w,
  h,
  fill,
  top = true,
  neer = false,
  nr = 0,
}: {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
  top?: boolean;
  /** Hangt onder de nullijn. */
  neer?: boolean;
  nr?: number;
}) {
  if (h <= 0) return null;
  const d = diepte(w);
  const dy = d * 0.7;
  const kant = `M${x + w} ${y}l${d} ${-dy}v${h}l${-d} ${dy}Z`;
  const dak = `M${x} ${y}l${d} ${-dy}h${w}l${-d} ${dy}Z`;
  return (
    <g className={neer ? "an-staaf neer" : "an-staaf"}>
      {d ? (
        <>
          <path d={kant} className={fill} />
          <path d={kant} fill="#00081c" opacity=".46" />
          {top ? (
            <>
              <path d={dak} className={fill} />
              <path d={dak} fill="#fff" opacity=".5" />
            </>
          ) : null}
        </>
      ) : null}
      <rect x={x} y={y} width={w} height={h} className={fill} />
      <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-glans)`} />
      {w > 14 && h > 10 ? <rect x={x + w * 0.12} y={y + 3} width={w * 0.12} height={h - 6} rx={2} fill="#fff" className="an-glans" style={{ animationDelay: `${(nr % 14) * 0.24}s` }} /> : null}
    </g>
  );
}

export type RingDeel = { key: string; label: string; value: number; display: string; fill: string; dot: string };

/** Liggende ring met dikte, met de waarden ernaast. */
export function Ring({ delen, label }: { delen: RingDeel[]; label: string }) {
  const v = useVloeit(delen.map((d) => Math.max(0, d.value)));
  const [kies, setKies] = useState<number | null>(null);
  const totaal = delen.reduce((s, d) => s + Math.max(0, d.value), 0);
  const som = v.reduce((s, x) => s + x, 0) || 1;
  const hoeken = v.map((x, i) => {
    const voor = v.slice(0, i).reduce((s, y) => s + y, 0);
    const a = -Math.PI / 2 + (voor / som) * Math.PI * 2;
    const l = (x / som) * Math.PI * 2;
    // een deel van 100% mag geen volledige cirkel worden: dan vallen begin- en eindpunt samen
    return [a + 0.02, a + Math.min(l, Math.PI * 2 - 0.001) - 0.02] as const;
  });
  const boog = (a0: number, a1: number, dy: number) => {
    if (a1 <= a0) return "";
    const R = 118;
    const r = 72;
    const punt = (a: number, q: number) => `${(150 + Math.cos(a) * q).toFixed(2)} ${(80 + dy + Math.sin(a) * q * 0.54).toFixed(2)}`;
    const groot = a1 - a0 > Math.PI ? 1 : 0;
    return `M${punt(a0, R)}A${R} ${R * 0.54} 0 ${groot} 1 ${punt(a1, R)}L${punt(a1, r)}A${r} ${r * 0.54} 0 ${groot} 0 ${punt(a0, r)}Z`;
  };
  const LAGEN = 12;
  return (
    <div className="grid items-center gap-x-6 gap-y-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(150px,1fr)]">
      <svg viewBox="20 6 260 166" role="img" aria-label={`${label}: ${delen.map((d) => `${d.label} ${d.display}`).join(", ")}`} className="mx-auto block w-full max-w-[300px] overflow-visible">
        <ellipse cx="150" cy="130" rx="120" ry="34" fill="#00081c" opacity=".28" />
        <g className="an-ring">
        {Array.from({ length: LAGEN + 1 }, (_, k) => (
          <g key={k}>
            {delen.map((d, i) => {
              const pad = boog(hoeken[i][0], hoeken[i][1], 24 - k * 2);
              if (!pad) return null;
              return (
                <g key={d.key} opacity={kies === null || kies === i ? 1 : 0.35} className="transition-opacity" onPointerEnter={() => setKies(i)} onPointerLeave={() => setKies(null)}>
                  <path d={pad} className={d.fill} />
                  {k < LAGEN ? <path d={pad} fill="#00081c" opacity=".45" /> : <path d={pad} fill="none" stroke="#fff" strokeOpacity=".5" />}
                </g>
              );
            })}
          </g>
        ))}
        {totaal ? <ellipse cx="150" cy="80" rx="118" ry="63.7" pathLength={100} className="an-licht" strokeWidth="2.4" /> : null}
        </g>
      </svg>
      <ul className="divide-y divide-line text-sm">
        {delen.map((d, i) => (
          <li key={d.key} className={cx("flex items-center gap-2.5 py-2.5 transition-opacity", kies !== null && kies !== i && "opacity-45")}>
            <span className={cx("h-2.5 w-2.5 shrink-0 rounded-[4px]", d.dot)} aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-muted">{d.label}</span>
            <strong className="font-extrabold tabular-nums">{d.display}</strong>
            <span className="w-10 text-right text-xs tabular-nums text-faint">{totaal ? Math.round((Math.max(0, d.value) / totaal) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
