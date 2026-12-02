import { vercelProjectWithDeploys } from "@/lib/vercel/client";
import { DEPLOY_STATE_LABEL, deployStats, type DeployState } from "@/lib/vercel/rules";
import { formatDateTime } from "@/lib/dates";
import { IconExternal } from "@/components/icons";
import { cx } from "@/components/ui";

const STATE_TONE: Record<DeployState, string> = {
  READY: "bg-ok/15 text-ok",
  ERROR: "bg-bad/15 text-bad-text",
  BUILDING: "bg-warn/15 text-warn",
  QUEUED: "bg-raised text-muted",
  INITIALIZING: "bg-raised text-muted",
  CANCELED: "bg-raised text-muted",
};

function Header() {
  return <p className="text-xs font-medium uppercase tracking-wide text-faint">Vercel</p>;
}

/** Live gegevens van het gekoppelde Vercel-project. Alleen lezen. */
export async function VercelInfo({ projectId }: { projectId: string }) {
  const result = await vercelProjectWithDeploys(projectId);

  if (result.state !== "ok") {
    return (
      <div className="border-t border-line py-3">
        <Header />
        <p className="mt-1 text-[14px] text-muted">{result.detail}</p>
      </div>
    );
  }

  const { project, deployments } = result.data;
  const latest = deployments[0] ?? null;
  const lastProd = deployments.find((d) => d.production) ?? null;
  const stats = deployStats(deployments, new Date());

  return (
    <div className="border-t border-line py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Header />
        {latest ? (
          <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATE_TONE[latest.state])}>
            {DEPLOY_STATE_LABEL[latest.state]}
          </span>
        ) : null}
      </div>

      <p className="mt-1 flex flex-wrap items-center gap-x-2 text-[15px]">
        <span className="font-medium">{project.name}</span>
        {project.framework ? <span className="text-xs text-faint">{project.framework}</span> : null}
      </p>

      {project.domains.length > 0 ? (
        <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Websites">
          {project.domains.map((url) => (
            <li key={url} className="max-w-full">
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex max-w-full items-center gap-1 rounded-md border border-line bg-raised/60 px-2 py-1 text-[13px] text-accent-soft hover:border-accent hover:underline"
              >
                <span className="truncate">{url.replace(/^https:\/\//, "")}</span>
                <IconExternal width={12} height={12} className="shrink-0" />
                <span className="sr-only">(opent in een nieuw tabblad)</span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[13px] text-muted">Nog geen domein.</p>
      )}

      {latest ? (
        <p className="mt-2 text-[13px] leading-snug text-muted">
          Laatste deploy{latest.createdAt ? ` ${formatDateTime(latest.createdAt)}` : ""}
          {latest.branch ? ` · ${latest.branch}` : ""}
          {latest.commitMessage ? <span className="block truncate text-text">{latest.commitMessage}</span> : null}
          {latest.url ? (
            <a href={latest.url} target="_blank" rel="noopener noreferrer" className="text-xs text-accent-soft hover:underline">
              Deze deploy bekijken
              <span className="sr-only"> (opent in een nieuw tabblad)</span>
            </a>
          ) : null}
        </p>
      ) : (
        <p className="mt-2 text-[13px] text-muted">Nog geen deploys.</p>
      )}

      <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-raised/60 px-2 py-1.5">
          <dt className="text-[10px] uppercase tracking-wider text-faint">Deploys 30 d</dt>
          <dd className="font-display text-[15px] font-bold tabular-nums">{stats.total}</dd>
        </div>
        <div className="rounded-lg bg-raised/60 px-2 py-1.5">
          <dt className="text-[10px] uppercase tracking-wider text-faint">Gelukt</dt>
          <dd className="font-display text-[15px] font-bold tabular-nums text-ok">{stats.ready}</dd>
        </div>
        <div className="rounded-lg bg-raised/60 px-2 py-1.5">
          <dt className="text-[10px] uppercase tracking-wider text-faint">Mislukt</dt>
          <dd className={cx("font-display text-[15px] font-bold tabular-nums", stats.failed > 0 ? "text-bad-text" : "")}>
            {stats.failed}
          </dd>
        </div>
      </dl>
      {lastProd?.createdAt && lastProd !== latest ? (
        <p className="mt-1.5 text-xs text-faint">Laatst live gezet {formatDateTime(lastProd.createdAt)}</p>
      ) : null}
      {project.repo ? <p className="mt-1 text-xs text-faint">Repo: {project.repo}</p> : null}
    </div>
  );
}

export function VercelInfoPending() {
  return (
    <div className="border-t border-line py-3">
      <Header />
      <p className="mt-1 animate-pulse text-[14px] text-muted">Ophalen…</p>
    </div>
  );
}
