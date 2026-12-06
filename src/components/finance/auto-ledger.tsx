import { cx } from "@/components/ui";
import { formatEuro } from "@/lib/finance/logic";
import { formatSignedEuro, monthLabel } from "@/lib/ledger/logic";
import { AUTO_ORIGIN_LABEL, diffIsOk, type AutoItem, type CompareRow } from "@/lib/finance/auto";

const dayFmt = new Intl.DateTimeFormat("nl-BE", { day: "numeric", month: "short", timeZone: "UTC" });

function tone(cents: number) {
  return cents > 0 ? "text-ok" : cents < 0 ? "text-bad-text" : "text-text";
}

/** Eén automatische regel (Wise of crypto). */
export function AutoItemRow({ item: t, compact }: { item: AutoItem; compact?: boolean }) {
  const showEur = t.approx && t.eurCents !== null;
  return (
    <li className={cx("flex items-baseline justify-between gap-3", compact ? "py-2 text-sm" : "py-2.5")}>
      <span className="min-w-0">
        <span className={cx("block truncate", !compact && "text-[15px]")}>{t.title}</span>
        <span className="text-xs text-faint">
          {dayFmt.format(new Date(`${t.date}T00:00:00Z`))} · {AUTO_ORIGIN_LABEL[t.origin]}
        </span>
      </span>
      <span className={cx("shrink-0 text-right tabular-nums", !compact && "text-[15px] font-semibold", t.sign > 0 ? "text-ok" : "text-bad-text")}>
        {t.sign > 0 ? "+" : "−"}
        {t.native}
        {showEur ? <span className="block text-xs font-normal text-faint">≈ {formatEuro(Math.abs(t.eurCents ?? 0))}</span> : null}
        {t.approx && t.eurCents === null ? <span className="block text-xs font-normal text-faint">koers onbekend</span> : null}
      </span>
    </li>
  );
}

/**
 * Controle in de Boekhouding: automatisch (Wise + crypto) naast wat je zelf ingaf, per maand, met het verschil.
 */
export function CompareTable({ rows }: { rows: CompareRow[] }) {
  const shown = rows.filter((r) => r.autoCount > 0 || r.manualCount > 0);
  if (shown.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
        Nog niets om te vergelijken in deze periode.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line card rounded-2xl border border-line bg-panel px-4">
      {shown.map((r) => {
        const ok = diffIsOk(r);
        return (
          <li key={r.month} className="py-3">
            <div className="mb-1.5 flex items-baseline justify-between gap-2">
              <span className="font-medium capitalize">{monthLabel(r.month)}</span>
              <span className={cx("text-sm font-semibold tabular-nums", ok ? "text-ok" : "text-bad-text")}>
                {ok ? "✓ klopt" : `verschil ${formatSignedEuro(r.diff)}`}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm tabular-nums">
              <div className="min-w-0">
                <p className="text-xs text-muted">Automatisch</p>
                <p className={cx("truncate", tone(r.autoNet))}>{formatSignedEuro(r.autoNet)}</p>
              </div>
              <div className="min-w-0">
                <p className="text-xs text-muted">Zelf ingegeven</p>
                <p className={cx("truncate", tone(r.manualNet))}>{formatSignedEuro(r.manualNet)}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Alle automatische regels (Wise + crypto) per maand, alleen lezen. */
export function AutoLedger({ items, notes }: { items: AutoItem[]; notes: string[] }) {
  const months = [...new Set(items.map((t) => t.date.slice(0, 7)))].sort().reverse();
  return (
    <>
      {notes.map((n) => (
        <p key={n} role="status" className="mb-2 text-sm text-muted">
          {n}
        </p>
      ))}
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          Geen automatische regels in deze periode.
        </p>
      ) : (
        <div className="space-y-4">
          {months.map((month) => {
            const tx = items.filter((t) => t.date.slice(0, 7) === month);
            const income = tx.reduce((s, t) => s + Math.max(0, t.eurCents ?? 0), 0);
            const expenses = tx.reduce((s, t) => s + Math.min(0, t.eurCents ?? 0), 0);
            return (
              <article key={month} className="card rounded-2xl border border-line bg-panel p-4">
                <header className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-line pb-2">
                  <h3 className="text-[16px] font-semibold capitalize">{monthLabel(month)}</h3>
                  <p className="text-sm tabular-nums text-muted">
                    <span className="text-ok">+{formatEuro(income)}</span>
                    <span className="mx-1.5 text-faint">·</span>
                    <span className="text-bad-text">−{formatEuro(Math.abs(expenses))}</span>
                    <span className="mx-1.5 text-faint">·</span>
                    <span className={cx("font-semibold", tone(income + expenses))}>{formatSignedEuro(income + expenses)}</span>
                  </p>
                </header>
                <ul className="divide-y divide-line">
                  {tx.map((t) => (
                    <AutoItemRow key={t.id} item={t} />
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
