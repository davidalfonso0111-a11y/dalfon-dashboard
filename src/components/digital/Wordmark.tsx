/** Woordmerk: DALFON in Orbitron, met DIGITAL TECHNOLOGIES kleiner eronder. */
export function Wordmark({ size = "sm", className = "" }: { size?: "sm" | "lg"; className?: string }) {
  const big = size === "lg";
  return (
    <span className={`inline-grid justify-items-center leading-none ${className}`} aria-label="DALFON Digital Technologies">
      <span
        aria-hidden="true"
        className={`font-orbitron font-black text-dd-text dd-glow-text ${big ? "text-[clamp(56px,11vw,148px)] tracking-[0.12em]" : "text-[20px] tracking-[0.16em]"}`}
      >
        DALFON
      </span>
      <span
        aria-hidden="true"
        className={`font-rajdhani font-semibold text-dd-cyan ${big ? "mt-3 text-[clamp(12px,1.6vw,20px)] tracking-[0.62em]" : "mt-1 text-[8.5px] tracking-[0.42em]"}`}
      >
        DIGITAL TECHNOLOGIES
      </span>
    </span>
  );
}
