import type { Pages } from "@/lib/digital/i18n/types";

type Screens = Pages["screens"];

/* Voorbeeldschermen: kleine, bewegende interfaces in SVG en CSS (digital.css: .dd-ui-…). Puur illustratie. */

const line = "rgb(0 229 255 / 0.3)";

function ShopScreen() {
  return (
    <svg viewBox="0 0 320 200" className="h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="dd-shop" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0f3a5c" />
          <stop offset="1" stopColor="#071524" />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill="#060d18" />
      <rect x="14" y="12" width="46" height="7" rx="3" fill="#00e5ff" />
      {[120, 156, 192].map((x) => (
        <rect key={x} x={x} y="13" width="24" height="5" rx="2.5" fill="#e6f7ff" opacity=".28" />
      ))}
      <g transform="translate(290 15)">
        <path d="M-9-5h3l2.5 9h9l2-6.500h-12" fill="none" stroke="#e6f7ff" strokeWidth="1.4" strokeLinejoin="round" />
        <circle className="dd-ui-badge" cx="8" cy="-6" r="4.5" fill="#ffb547" />
      </g>
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(${14 + i * 100} 34)`}>
          <g className={`dd-ui-product dd-ui-product-${i}`}>
            <rect width="92" height="150" rx="8" fill="url(#dd-shop)" stroke={line} />
            <ellipse cx="46" cy="84" rx="26" ry="5" fill="#00e5ff" opacity=".16" />
            <g className="dd-ui-bob" style={{ animationDelay: `${i * -0.7}s` }}>
              {i === 0 && <path d="M46 24l22 12v26L46 74 24 62V36zM46 24v24M24 36l22 12 22-12M46 48v26" fill="rgb(0 229 255 / .12)" stroke="#7df4ff" strokeWidth="1.3" strokeLinejoin="round" />}
              {i === 1 && <path d="M46 22a27 27 0 1 0 .01 0M46 36a13 13 0 1 0 .01 0" fill="rgb(255 181 71 / .1)" stroke="#ffc983" strokeWidth="1.3" />}
              {i === 2 && <path d="M46 22l25 46H21zM46 22v46M33.5 45h25" fill="rgb(59 130 246 / .16)" stroke="#8fb8ff" strokeWidth="1.3" strokeLinejoin="round" />}
            </g>
            <rect x="10" y="100" width="50" height="5" rx="2.5" fill="#e6f7ff" opacity=".7" />
            <rect x="10" y="111" width="34" height="4" rx="2" fill="#e6f7ff" opacity=".28" />
            <rect className="dd-ui-buy" x="10" y="126" width="72" height="14" rx="5" fill="#00e5ff" />
          </g>
        </g>
      ))}
      <path className="dd-ui-pointer" d="M0 0l0 15 4-3.5 2.8 6 2.6-1.2-2.7-5.8 5.3-.4z" fill="#fff" stroke="#04070d" strokeWidth=".8" />
    </svg>
  );
}

function AppScreen() {
  return (
    <svg viewBox="0 0 120 240" className="h-full w-full" aria-hidden="true">
      <rect width="120" height="240" fill="#060d18" />
      <rect x="42" y="7" width="36" height="8" rx="4" fill="#000" />
      <rect x="12" y="28" width="44" height="6" rx="3" fill="#e6f7ff" opacity=".8" />
      <rect x="12" y="39" width="28" height="4" rx="2" fill="#e6f7ff" opacity=".28" />
      <rect x="10" y="54" width="100" height="66" rx="10" fill="#0b1b2e" stroke={line} />
      <path className="dd-ui-area" d="M16 110L16 98 30 92 44 96 58 80 72 84 86 68 104 62V110z" fill="#00e5ff" opacity=".14" />
      <path className="dd-ui-chart" d="M16 98L30 92 44 96 58 80 72 84 86 68 104 62" pathLength="1" fill="none" stroke="#00e5ff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <circle className="dd-ui-ping" cx="104" cy="62" r="3" fill="#fff" />
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(10 ${130 + i * 27})`}>
          <rect width="100" height="22" rx="7" fill="#0b1b2e" />
          <circle cx="12" cy="11" r="5" fill="none" stroke={i === 1 ? "#ffb547" : "#00e5ff"} strokeWidth="1.4" />
          <path className="dd-ui-check" style={{ animationDelay: `${i * 0.9}s` }} d="M9.5 11l2 2 3.5-4" pathLength="1" fill="none" stroke="#e6f7ff" strokeWidth="1.4" strokeLinecap="round" />
          <rect x="24" y="8" width={56 - i * 9} height="5" rx="2.5" fill="#e6f7ff" opacity=".45" />
        </g>
      ))}
      <g className="dd-ui-toast">
        <rect x="8" y="20" width="104" height="26" rx="9" fill="#12304a" stroke="#00e5ff" strokeOpacity=".6" />
        <circle cx="21" cy="33" r="6" fill="#00e5ff" />
        <rect x="33" y="27" width="50" height="4.5" rx="2" fill="#e6f7ff" />
        <rect x="33" y="35" width="66" height="4" rx="2" fill="#e6f7ff" opacity=".4" />
      </g>
      <rect x="42" y="230" width="36" height="3" rx="1.5" fill="#e6f7ff" opacity=".5" />
    </svg>
  );
}

function ChatScreen({ screens }: { screens: Screens }) {
  const bubble = "dd-ui-msg fill-[#0f2a42]";
  return (
    <svg viewBox="0 0 260 195" className="h-full w-full" aria-hidden="true" fontFamily="var(--font-sans)" fontSize="10.5">
      <rect width="260" height="195" fill="#060d18" />
      <circle cx="22" cy="19" r="8" fill="none" stroke="#00e5ff" strokeOpacity=".5" />
      <circle className="dd-ui-ping" cx="22" cy="19" r="4" fill="#00e5ff" />
      <rect x="37" y="16" width="56" height="6" rx="3" fill="#e6f7ff" opacity=".7" />
      <path d="M0 36h260" stroke={line} />
      <g className="dd-ui-msg" style={{ "--n": 0 } as React.CSSProperties}>
        <rect x="104" y="46" width="144" height="24" rx="9" fill="#00b8d4" />
        <text x="115" y="62" fill="#02141c">{screens.question}</text>
      </g>
      <g className="dd-ui-dots" fill="#7df4ff">
        <circle cx="20" cy="88" r="2.5" />
        <circle cx="29" cy="88" r="2.5" />
        <circle cx="38" cy="88" r="2.5" />
      </g>
      <g className={bubble} style={{ "--n": 1 } as React.CSSProperties}>
        <rect x="12" y="77" width="178" height="24" rx="9" />
        <text x="22" y="93" fill="#e6f7ff">{screens.answer}</text>
      </g>
      <g className="dd-ui-msg" style={{ "--n": 2 } as React.CSSProperties}>
        {["10:00", "14:30", "16:00"].map((h, i) => (
          <g key={h} transform={`translate(${12 + i * 54} 109)`}>
            <rect className={i === 1 ? "dd-ui-pick" : ""} width="48" height="22" rx="8" fill="#0a1a2b" stroke="#00e5ff" strokeOpacity=".6" />
            <text x="24" y="15" textAnchor="middle" fill="#e6f7ff">
              {h}
            </text>
          </g>
        ))}
      </g>
      <g className={bubble} style={{ "--n": 3 } as React.CSSProperties}>
        <rect x="12" y="142" width="172" height="36" rx="9" stroke="#ffb547" strokeOpacity=".7" />
        <text x="22" y="157" fill="#ffc983">{screens.booked}</text>
        <text x="22" y="170" fill="#e6f7ff">{screens.when}</text>
      </g>
    </svg>
  );
}

/** Automatisering: een pakketje loopt door de stappen van een workflow. */
function FlowScreen({ screens }: { screens: Screens }) {
  const places = [[14, 80], [120, 80], [226, 30], [226, 130]];
  return (
    <svg viewBox="0 0 320 200" width="100%" height="100%" fontFamily="var(--font-sans)" fontSize="9.5">
      <rect width="320" height="200" fill="#060d18" />
      <path d="M94 97h26M200 97c16 0 10-50 26-50M200 97c16 0 10 50 26 50" fill="none" stroke="#1d5a78" strokeWidth="1.6" />
      {places.map(([x, y], i) => (
        <g key={i} className="dd-ui-node" style={{ "--n": i < 2 ? i : 2 } as React.CSSProperties}>
          <rect x={x} y={y} width="80" height="34" rx="8" fill="#0b1b2e" stroke="#00e5ff" strokeOpacity=".55" />
          <circle cx={x + 13} cy={y + 17} r="4" fill={i === 0 ? "#ffb547" : "#00e5ff"} />
          <text x={x + 22} y={y + 20.5} fill="#e6f7ff" fontSize={screens.flow[i].length > 11 ? 7.4 : 9}>
            {screens.flow[i]}
          </text>
        </g>
      ))}
      <circle className="dd-ui-packet dd-ui-packet-a" r="4" fill="#fff" />
      <circle className="dd-ui-packet dd-ui-packet-b" r="4" fill="#fff" />
    </svg>
  );
}

const FRAME: Record<"laptop" | "phone" | "tablet" | "flow", { box: string; Screen: (p: { screens: Screens }) => React.ReactNode }> = {
  laptop: { box: "aspect-[16/10] w-full max-w-[320px] rounded-[12px]", Screen: ShopScreen },
  phone: { box: "aspect-[1/2] h-full rounded-[22px]", Screen: AppScreen },
  tablet: { box: "aspect-[4/3] w-full max-w-[290px] rounded-[16px]", Screen: ChatScreen },
  flow: { box: "aspect-[16/10] w-full max-w-[320px] rounded-[12px]", Screen: FlowScreen },
};

/** Welk voorbeeldscherm bij welke dienst hoort. */
export const DEVICE_FOR = { web: "laptop", app: "phone", chatbot: "tablet", automation: "flow" } as const;

/** Een toestel met een bewegend voorbeeldscherm. Staat stil zolang het buiten beeld is (data-live). */
export function Device({ kind, screens, large = false }: { kind: keyof typeof FRAME; screens: Screens; large?: boolean }) {
  const { box, Screen } = FRAME[kind];
  return (
    <div data-live aria-hidden="true" className={`flex items-center justify-center ${large ? "h-[clamp(260px,62vw,400px)]" : "h-[230px]"}`}>
      <div className={`dd-device relative overflow-hidden ${large ? box.replace(/max-w-\[\d+px\]/, "max-w-[520px]") : box}`}>
        <Screen screens={screens} />
      </div>
    </div>
  );
}

