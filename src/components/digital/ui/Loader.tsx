/** Laadbalk in HUD-stijl: percentage, balk en systeemregels. Zichtbaar terwijl de 3D-onderdelen laden. */
export function Loader({ progress, label, title, lines }: { progress: number; label: string; title: string; lines: string[] }) {
  const pct = Math.max(0, Math.min(100, Math.round(progress)));
  return (
    <div className="w-[min(420px,86vw)]" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={label}>
      <div className="flex items-end justify-between">
        <span className="dd-label">{title}</span>
        <span className="font-orbitron text-[28px] font-bold tabular-nums text-dd-cyan dd-glow-text">{pct}%</span>
      </div>
      <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-[rgb(0_229_255/0.12)]">
        <div className="h-full bg-dd-cyan shadow-[0_0_12px_rgb(0_229_255/0.9)] transition-[width] duration-300" style={{ width: `${pct}%` }} />
      </div>
      <ul className="mt-3 space-y-1 font-mono text-[11.5px] text-dd-muted">
        {lines.map((l) => (
          <li key={l}>
            <span className="text-dd-cyan">›</span> {l}
          </li>
        ))}
      </ul>
    </div>
  );
}
