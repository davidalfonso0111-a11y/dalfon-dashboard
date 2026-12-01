import { loadProjects } from "@/lib/projects/data";
import { toStatusChecks } from "@/lib/projects/logic";
import { checkLink } from "@/lib/status/check";
import type { CheckResult } from "@/lib/status/check-rules";
import { recordCheck } from "@/lib/status/record";
import { StatusPanel } from "./status-panel";

function unknownResult(): CheckResult {
  return {
    state: "unknown",
    statusCode: null,
    ms: null,
    detail: "Check kon niet uitgevoerd worden",
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Controleert alle onderdelen van alle projecten tegelijk en toont de statuszin.
 * Faalt iets onverwachts, dan wordt dat "onbekend": nooit stilzwijgend groen.
 */
export async function StatusSection() {
  const loaded = await loadProjects();

  if (!loaded.ok) {
    return (
      <StatusPanel
        checks={[{ id: "projecten", label: "Projecten", state: "unknown", checkedAt: null }]}
      />
    );
  }

  const links = loaded.data.flatMap((p) => p.links);
  const entries = await Promise.all(
    links.map(async (link) => {
      const result = await checkLink(link.kind, link.url).catch(unknownResult);
      await recordCheck(link.id, result).catch(() => undefined);
      return [link.id, result] as const;
    }),
  );

  return <StatusPanel checks={toStatusChecks(loaded.data, new Map(entries))} />;
}
