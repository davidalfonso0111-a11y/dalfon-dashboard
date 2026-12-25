import Link from "next/link";
import { loadN8nStatus } from "@/lib/n8n/client";
import { loadProjects } from "@/lib/projects/data";
import { checkLink } from "@/lib/status/check";
import type { CheckResult } from "@/lib/status/check-rules";
import { recordCheck } from "@/lib/status/record";
import { LoadError } from "@/components/load-error";
import { cx } from "@/components/ui";

const unknown = (): CheckResult => ({
  state: "unknown",
  statusCode: null,
  ms: null,
  detail: "Kon niet gecontroleerd worden",
  checkedAt: new Date().toISOString(),
});

const DOT = { ok: "bg-ok", down: "bg-bad", unknown: "bg-warn" } as const;
const WORD = { ok: "Online", down: "Offline", unknown: "Onbekend" } as const;

function Row({ state, label, detail }: { state: keyof typeof DOT; label: string; detail?: string }) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span aria-hidden="true" className={cx("h-2.5 w-2.5 shrink-0 rounded-full", DOT[state])} />
      <span className="min-w-0 flex-1 truncate text-[14.5px]">{label}</span>
      <span className={cx("shrink-0 text-sm", state === "down" ? "text-bad-text" : "text-muted")}>
        {detail ?? WORD[state]}
      </span>
    </li>
  );
}

/** Draait n8n? Alleen voor de beheerder. */
export async function N8nSummary() {
  const result = await loadN8nStatus();
  if (result.state === "not-configured") return null;
  const status = result.state === "ok" ? result.status : null;
  const broken = status?.instances.filter((i) => i.error) ?? [];
  const up = status !== null && broken.length === 0;
  const active = status?.instances.reduce((s, i) => s + i.active, 0) ?? 0;
  const total = status?.instances.reduce((s, i) => s + i.total, 0) ?? 0;
  return (
    <ul className="divide-y divide-line">
      <Row
        state={up ? "ok" : "down"}
        label="n8n (bots en koppelingen)"
        detail={
          up
            ? `Draait · ${active} van ${total} actief${status.errors24h > 0 ? ` · ${status.errors24h} fouten (24u)` : ""}`
            : result.state === "error"
              ? "Niet bereikbaar"
              : "Deels niet bereikbaar"
        }
      />
    </ul>
  );
}

/** Elke projectlink echt aanroepen en tonen wat online en offline is; problemen bovenaan. */
export async function ProjectStatus() {
  const loaded = await loadProjects();
  if (!loaded.ok) return <LoadError what="Je projecten" />;

  const rows = (
    await Promise.all(
      loaded.data.map(async (p) => {
        if (p.links.length === 0) return [{ id: p.id, label: p.name, state: "unknown" as const, detail: "Geen link" }];
        return Promise.all(
          p.links.map(async (link) => {
            const result = await checkLink(link.kind, link.url).catch(unknown);
            await recordCheck(link.id, result).catch(() => undefined);
            const host = URL.canParse(link.url) ? new URL(link.url).hostname.replace(/^www\./, "") : link.url;
            return {
              id: link.id,
              label: `${p.name} · ${host}`,
              state: result.state,
              detail: result.state === "ok" ? "Online" : result.state === "down" ? "Offline" : result.detail,
            };
          }),
        );
      }),
    )
  ).flat();

  const order = { down: 0, unknown: 1, ok: 2 } as const;
  rows.sort((a, b) => order[a.state] - order[b.state] || a.label.localeCompare(b.label));
  const down = rows.filter((r) => r.state === "down").length;
  const ok = rows.filter((r) => r.state === "ok").length;

  return (
    <>
      <p className={cx("py-2 text-sm font-medium", down > 0 ? "text-bad-text" : "text-muted")}>
        {ok} online · {down} offline{rows.length - ok - down > 0 ? ` · ${rows.length - ok - down} niet te controleren` : ""}
      </p>
      {rows.length === 0 ? (
        <p className="py-3 text-sm text-muted">
          Voeg links toe bij <Link href="/projecten" className="underline">Projecten</Link>.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <Row key={r.id} state={r.state} label={r.label} detail={r.detail} />
          ))}
        </ul>
      )}
    </>
  );
}
