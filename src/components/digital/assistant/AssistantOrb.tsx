"use client";

import { forwardRef } from "react";
import type { Ui } from "@/lib/digital/i18n/types";

export type OrbState = keyof Ui["ai"]["states"];

/**
 * De bol van DALFON AI rechtsonder, met vier toestanden: rustig pulseren (idle), snellere ringen
 * (luistert), ronddraaiende puntjes (denkt na) en een golf (spreekt). Eigen ontwerp in SVG en CSS.
 */
export const AssistantOrb = forwardRef<HTMLButtonElement, { t: Ui["ai"]; state: OrbState; open: boolean; onClick: () => void }>(
  function AssistantOrb({ t, state, open, onClick }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        data-assistant-orb
        data-state={state}
        onClick={onClick}
        aria-expanded={open}
        aria-controls="dd-assistant-panel"
        aria-label={open ? t.close : `${t.open} (${t.states[state]})`}
        className="dd-orb fixed bottom-5 right-5 z-[45] grid h-16 w-16 place-items-center rounded-full sm:bottom-7 sm:right-7"
      >
        <svg viewBox="0 0 64 64" className="h-full w-full overflow-visible" aria-hidden="true">
          <defs>
            <radialGradient id="dd-orb-core" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#E6FDFF" />
              <stop offset="35%" stopColor="#00E5FF" />
              <stop offset="100%" stopColor="#0A3A5A" stopOpacity="0" />
            </radialGradient>
          </defs>
          <circle className="dd-orb-ring dd-orb-ring-1" cx="32" cy="32" r="26" />
          <circle className="dd-orb-ring dd-orb-ring-2" cx="32" cy="32" r="30" />
          <circle className="dd-orb-core" cx="32" cy="32" r="17" fill="url(#dd-orb-core)" />
          <g className="dd-orb-dots">
            <circle cx="32" cy="9" r="2.2" />
            <circle cx="52" cy="43.5" r="2.2" />
            <circle cx="12" cy="43.5" r="2.2" />
          </g>
          <path className="dd-orb-wave" d="M18 32 Q22 24 26 32 T34 32 T42 32 T46 32" />
        </svg>
      </button>
    );
  },
);
