import { cx } from "./ui";

/**
 * Logo van Dalfon Digital Technologies: een "D" in een afgerond vierkant met een blauwe streep.
 * Op donker wit met een zwarte D, op licht omgekeerd (volgt de tekstkleur).
 */
export function Logo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className={cx("shrink-0", className)}>
      <rect width="64" height="64" rx="15" className="fill-text" />
      <path
        d="M21 15h11a17 17 0 0 1 0 34H21z"
        fill="none"
        strokeWidth="5.5"
        strokeLinejoin="round"
        className="stroke-ink"
      />
      <path d="M21 32h14" strokeWidth="5.5" strokeLinecap="round" className="stroke-accent" />
    </svg>
  );
}

/** Logo met woordmerk: DALFON / DASHBOARD, zoals in de Dalfon-huisstijl. */
export function Brand({ className, sub = "Dashboard" }: { className?: string; sub?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-3", className)} aria-label={`Dalfon ${sub}`}>
      <Logo />
      <span className="grid leading-none" aria-hidden="true">
        <b className="font-display text-[16px] font-extrabold tracking-[0.2em] text-text">DALFON</b>
        <i className="mt-1 font-display text-[8px] font-semibold not-italic tracking-[0.32em] text-accent-soft uppercase">
          {sub}
        </i>
      </span>
    </span>
  );
}
