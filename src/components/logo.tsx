import { cx } from "./ui";

/**
 * Beeldmerk van DALFON Digital Technologies: een "D" in een afgerond vlak in elektrisch blauw,
 * met een zachte gloed. Werkt op donker en licht.
 */
export function Logo({
  size = 36,
  className,
  gradientId = "dalfon-mark",
}: {
  size?: number;
  className?: string;
  /** Uniek per plek: een verlooplijn in een verborgen svg (display: none) werkt elders niet. */
  gradientId?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden="true"
      className={cx("shrink-0 drop-shadow-[0_0_14px_rgb(59_130_246/0.45)]", className)}
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1d4ed8" />
          <stop offset="0.6" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill={`url(#${gradientId})`} />
      <path d="M22 16h10a16 16 0 0 1 0 32H22z" fill="none" stroke="#fff" strokeWidth="5.5" strokeLinejoin="round" />
    </svg>
  );
}

/** Logo met woordmerk: DALFON in grote, strakke letters, daaronder DIGITAL TECHNOLOGIES in kleine kapitalen. */
export function Brand({
  className,
  sub = "Digital Technologies",
  compact = false,
}: {
  className?: string;
  sub?: string;
  /** Alleen het beeldmerk (ingeklapte zijbalk). */
  compact?: boolean;
}) {
  return (
    <span className={cx("inline-flex items-center gap-3", className)} aria-label={`DALFON ${sub}`}>
      <Logo />
      {compact ? null : (
        <span className="brand-word grid leading-none" aria-hidden="true">
          <b className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-text">DALFON</b>
          <i className="mt-1.5 whitespace-nowrap text-[10px] font-semibold not-italic uppercase tracking-[0.28em] text-muted">
            {sub}
          </i>
        </span>
      )}
    </span>
  );
}

/**
 * Het officiële D-logo van Dalfon Digital Technologies (hetzelfde als het icoon van de site):
 * wit vlak, inktzwarte D met een elektrisch blauwe balk. Werkt op donkere achtergronden.
 */
export function LogoD({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" className={cx("shrink-0", className)}>
      <rect className="logo-tile" width="64" height="64" rx="15" fill="#ffffff" />
      <path className="logo-d" d="M21 15h11a17 17 0 0 1 0 34H21z" fill="none" stroke="#0b0d12" strokeWidth="5.5" strokeLinejoin="round" />
      <path d="M21 32h14" stroke="#2f6bff" strokeWidth="5.5" strokeLinecap="round" />
    </svg>
  );
}

/** D-logo met woordmerk DALFON en daaronder DIGITAL TECHNOLOGIES, voor de landingspage. */
export function BrandD({ className }: { className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-3", className)} aria-label="DALFON Digital Technologies">
      <LogoD />
      <span className="grid leading-none" aria-hidden="true">
        <b className="font-display text-[22px] font-extrabold tracking-[0.02em] text-text">DALFON</b>
        <i className="mt-1.5 whitespace-nowrap text-[9.5px] font-semibold not-italic uppercase tracking-[0.28em] text-muted">
          Digital Technologies
        </i>
      </span>
    </span>
  );
}
