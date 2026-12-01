import { checkLink } from "@/lib/status/check";
import { recordCheck } from "@/lib/status/record";
import { formatDateTime } from "@/lib/dates";
import type { ProjectLink } from "@/lib/projects/logic";
import { LinkRowShell } from "./link-rows";

/**
 * Voert de online-check voor één onderdeel uit tijdens het renderen
 * en streamt het resultaat zodra het er is.
 */
export async function LinkStatus({ link }: { link: ProjectLink }) {
  const result = await checkLink(link.kind, link.url);
  await recordCheck(link.id, result);

  return (
    <LinkRowShell state={result.state} label={link.label} kind={link.kind} url={link.url}>
      {result.state === "ok" ? (
        <>
          <p className="font-medium text-ok">Online</p>
          {result.ms !== null ? <p className="text-faint">{result.ms} ms</p> : null}
        </>
      ) : result.state === "down" ? (
        <>
          <p className="font-medium text-bad">Offline</p>
          <p className="text-muted">{result.detail}</p>
          <p className="text-faint">
            {link.last_ok_at
              ? `Laatst online ${formatDateTime(link.last_ok_at)}`
              : "Nog nooit online gezien"}
          </p>
        </>
      ) : (
        <>
          <p className="font-medium text-muted">Onbekend</p>
          <p className="text-faint">{result.detail}</p>
        </>
      )}
    </LinkRowShell>
  );
}
