import { MARK_SUB_GAP_RATIO, MARK_SUB_RATIO, MARK_SUB_TRACKING_EM, MARK_TRACKING_EM, NAV_MARK_PX } from "@/lib/digital/introLayout";

/**
 * Woordmerk: DALFON in Orbitron, met DIGITAL TECHNOLOGIES kleiner en even breed eronder.
 * Alle maten volgen uit `px` (grootte van DALFON), zodat de intro dezelfde vorm groot kan tonen.
 */
export function Wordmark({ px = NAV_MARK_PX, className = "", glow = true }: { px?: number; className?: string; glow?: boolean }) {
  return (
    <span className={`inline-grid justify-items-center whitespace-nowrap leading-none ${className}`} aria-label="DALFON Digital Technologies">
      <span
        aria-hidden="true"
        data-mark-main
        className={`font-orbitron font-black text-dd-text ${glow ? "dd-glow-text" : ""}`}
        style={{ fontSize: px, letterSpacing: `${MARK_TRACKING_EM}em` }}
      >
        DALFON
      </span>
      <span
        aria-hidden="true"
        data-mark-sub
        className="font-rajdhani font-semibold text-dd-cyan"
        style={{ fontSize: px * MARK_SUB_RATIO, letterSpacing: `${MARK_SUB_TRACKING_EM}em`, marginTop: px * MARK_SUB_GAP_RATIO }}
      >
        DIGITAL TECHNOLOGIES
      </span>
    </span>
  );
}
