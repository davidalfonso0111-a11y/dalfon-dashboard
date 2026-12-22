import type { ServiceId } from "@/lib/digital/i18n/types";

/** Eigen lijniconen per dienst, met een kleine animatie bij hover (zie digital.css: .dd-svc). */
export function ServiceIcon({ id }: { id: ServiceId }) {
  const common = { width: 56, height: 56, viewBox: "0 0 56 56", fill: "none", stroke: "currentColor", strokeWidth: 1.5, "aria-hidden": true as const };
  if (id === "web")
    return (
      <svg {...common}>
        <rect x="6" y="10" width="44" height="34" rx="4" />
        <path d="M6 18h44" />
        <circle cx="11" cy="14" r="1" fill="currentColor" />
        <circle cx="15" cy="14" r="1" fill="currentColor" />
        <path className="dd-svc-draw" d="M13 26h18M13 32h26M13 38h12" strokeLinecap="round" />
      </svg>
    );
  if (id === "app")
    return (
      <svg {...common}>
        <rect x="16" y="5" width="24" height="46" rx="5" />
        <path d="M25 9h6" strokeLinecap="round" />
        <rect className="dd-svc-pop" x="20" y="16" width="16" height="7" rx="2" />
        <path d="M20 30h16M20 35h10" strokeLinecap="round" />
      </svg>
    );
  if (id === "chatbot")
    return (
      <svg {...common}>
        <path d="M8 12h30a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H20l-8 7v-7H8a4 4 0 0 1-4-4V16a4 4 0 0 1 4-4z" />
        <circle className="dd-svc-dot" cx="15" cy="23" r="2" fill="currentColor" />
        <circle className="dd-svc-dot" cx="23" cy="23" r="2" fill="currentColor" />
        <circle className="dd-svc-dot" cx="31" cy="23" r="2" fill="currentColor" />
        <path d="M46 22h2a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4h-2v6l-7-6h-9" strokeOpacity=".5" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="10" cy="28" r="5" />
      <circle cx="28" cy="12" r="5" />
      <circle cx="28" cy="44" r="5" />
      <circle cx="46" cy="28" r="5" />
      <path d="M14 25l10-10M14 31l10 10M32 15l10 10M32 41l10-10" strokeOpacity=".6" />
      <circle className="dd-svc-flow" cx="10" cy="28" r="2" fill="#FFB547" stroke="none" />
    </svg>
  );
}
