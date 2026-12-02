import Link from "next/link";
import { cx } from "@/components/ui";
import { formatTime } from "@/lib/dates";
import type { StatusCheck } from "@/lib/status/summary";
import { summarizeStatus } from "@/lib/status/summary";

const dot: Record<"ok" | "bad" | "unknown" | "pending", string> = {
  ok: "bg-ok shadow-[0_0_0_4px] shadow-ok/15",
  bad: "bg-bad shadow-[0_0_0_4px] shadow-bad/15",
  unknown: "border-2 border-dashed border-unknown bg-transparent",
  pending: "border-2 border-dashed border-faint bg-transparent animate-pulse",
};

const headlineClass =
  "text-[22px] font-semibold leading-[1.15] tracking-[-0.015em] [font-stretch:85%] sm:text-[34px] md:text-[44px]";

/** Laatste controletijdstip van alle checks, of null als er geen is. */
function latestCheck(checks: StatusCheck[]): string | null {
  const times = checks.map((c) => c.checkedAt).filter((t): t is string => Boolean(t));
  if (times.length === 0) return null;
  return times.reduce((a, b) => (a > b ? a : b));
}

/**
 * De statuszin bovenaan "Vandaag". Groot en eerlijk:
 * groen alleen als alles écht gecontroleerd en in orde is.
 */
export function StatusPanel({ checks }: { checks: StatusCheck[] }) {
  const summary = summarizeStatus(checks);
  const checkedAt = latestCheck(checks);

  return (
    <section aria-label="Status" className="mb-12">
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className={cx("mt-[0.55em] h-3 w-3 shrink-0 rounded-full", dot[summary.tone])}
        />
        <div className="min-w-0">
          <p
            className={cx(
              headlineClass,
              summary.tone === "bad"
                ? "text-bad"
                : checks.length === 0
                  ? "text-text/75"
                  : "text-text",
            )}
          >
            {summary.headline}
          </p>

          {summary.problems.length > 0 ? (
            <ul className="mt-3 space-y-1 text-[15px]">
              {summary.problems.map((p) => (
                <li key={p.id} className="text-muted">
                  <span className={p.state === "down" ? "text-bad" : "text-text"}>
                    {p.label}
                  </span>{" "}
                  is {p.state === "down" ? "offline" : "onbekend"}
                </li>
              ))}
            </ul>
          ) : null}

          {checks.length === 0 ? (
            <p className="mt-3 max-w-prose text-muted">
              Voeg bij{" "}
              <Link
                href="/projecten"
                className="text-text underline decoration-line-strong underline-offset-4 hover:decoration-text"
              >
                Projecten
              </Link>{" "}
              je websites toe, dan zie je hier meteen of alles draait.
            </p>
          ) : checkedAt ? (
            <p className="mt-3 text-sm text-faint">
              Gecontroleerd om {formatTime(checkedAt)} ·{" "}
              <Link
                href="/projecten"
                className="underline decoration-line underline-offset-4 hover:text-muted"
              >
                Bekijk per project
              </Link>
            </p>
          ) : null}
        </div>
      </div>
    </section>
  );
}

/** Getoond terwijl de websites nog gecontroleerd worden. */
export function StatusPanelSkeleton() {
  return (
    <section aria-label="Status" aria-busy="true" className="mb-12">
      <div className="flex items-start gap-4">
        <span
          aria-hidden="true"
          className={cx("mt-[0.55em] h-3 w-3 shrink-0 rounded-full", dot.pending)}
        />
        <p className={cx(headlineClass, "text-text/60")}>Websites controleren…</p>
      </div>
    </section>
  );
}
