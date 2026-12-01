import { cx } from "./ui";

/** Logo van AB structured: monogram "AB" in een afgerond vierkant, in de accentkleur. */
export function Logo({ size = 28, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      aria-hidden="true"
      className={cx("shrink-0", className)}
    >
      <rect width="32" height="32" rx="8" className="fill-accent" />
      <g
        fill="none"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-accent-ink"
      >
        <path d="M5.5 22.5 10.75 9.5 16 22.5M7.4 18h6.7" />
        <path d="M19 9.5v13M19 9.5h3.2a3.1 3.1 0 0 1 0 6.2H19M19 15.7h4a3.4 3.4 0 0 1 0 6.8H19" />
      </g>
    </svg>
  );
}

/** Logo met de naam ernaast. */
export function Brand({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2.5", className)}>
      <Logo />
      <span className="text-[15px] font-semibold tracking-tight">AB structured</span>
    </span>
  );
}
