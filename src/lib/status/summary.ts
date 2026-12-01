/**
 * Samenvatting van alle statuscontroles voor de startpagina.
 * Regel: "Alles draait" verschijnt ALLEEN als er minstens één controle is
 * en élke controle echt geslaagd is. Onbekend of niet gekoppeld is nooit groen.
 */

export type CheckState = "ok" | "down" | "unknown" | "not_connected";

export type StatusCheck = {
  id: string;
  label: string;
  state: CheckState;
  checkedAt: string | null;
};

export type StatusSummary = {
  tone: "ok" | "bad" | "unknown";
  headline: string;
  problems: StatusCheck[];
};

export function summarizeStatus(checks: StatusCheck[]): StatusSummary {
  const connected = checks.filter((c) => c.state !== "not_connected");

  if (connected.length === 0) {
    return {
      tone: "unknown",
      headline: "Statuscontroles zijn nog niet gekoppeld.",
      problems: [],
    };
  }

  const down = connected.filter((c) => c.state === "down");
  const unknown = connected.filter((c) => c.state === "unknown");

  if (down.length > 0) {
    return {
      tone: "bad",
      headline:
        down.length === 1
          ? `${down[0].label} werkt niet.`
          : `${down.length} dingen werken niet.`,
      problems: [...down, ...unknown],
    };
  }

  if (unknown.length > 0) {
    return {
      tone: "unknown",
      headline:
        unknown.length === 1
          ? `De status van ${unknown[0].label} is onbekend.`
          : `De status van ${unknown.length} onderdelen is onbekend.`,
      problems: unknown,
    };
  }

  return { tone: "ok", headline: "Alles draait.", problems: [] };
}
