import { IconChevron, IconExternal } from "@/components/icons";
import { cx } from "@/components/ui";
import { formatDateTime, formatTime } from "@/lib/dates";
import { loadN8nStatus } from "@/lib/n8n/client";
import {
  ago,
  describeInstanceError,
  runStatus,
  splitWorkflows,
  type N8nInstance,
  type N8nWorkflow,
  type RunTone,
} from "@/lib/n8n/rules";

const toneText: Record<RunTone, string> = {
  ok: "text-ok",
  bad: "text-bad",
  busy: "text-warn",
  muted: "text-muted",
};

const toneDot: Record<RunTone, string> = {
  ok: "bg-ok shadow-[0_0_0_3px] shadow-ok/15",
  bad: "bg-bad shadow-[0_0_0_3px] shadow-bad/15",
  busy: "bg-warn shadow-[0_0_0_3px] shadow-warn/15",
  muted: "border-2 border-dashed border-unknown",
};

function Dot({ tone }: { tone: RunTone }) {
  return (
    <span
      aria-hidden="true"
      className={cx("mt-[7px] h-2.5 w-2.5 shrink-0 rounded-full", toneDot[tone])}
    />
  );
}

function InstanceCard({ instance }: { instance: N8nInstance }) {
  const tone: RunTone = !instance.configured ? "muted" : instance.error ? "bad" : "ok";
  return (
    <div className="card rounded-2xl border border-line bg-panel px-5 py-4">
      <div className="flex items-start gap-3">
        <Dot tone={tone} />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2 text-[17px] font-semibold">
            {instance.label}
            {instance.baseUrl ? (
              <a
                href={instance.baseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[13px] font-normal text-muted hover:text-text"
              >
                Open n8n
                <IconExternal width={12} height={12} />
                <span className="sr-only">(opent in een nieuw tabblad)</span>
              </a>
            ) : null}
          </p>
          {!instance.configured ? (
            <p className="mt-1 text-[14px] text-muted">Niet gekoppeld</p>
          ) : instance.error ? (
            <>
              <p className="mt-1 text-[14px] font-medium text-bad">Niet bereikbaar</p>
              <p className="text-[13px] text-muted">{describeInstanceError(instance.error)}</p>
            </>
          ) : (
            <>
              <p className="mt-1 text-[14px] font-medium text-ok">Draait</p>
              <p className="text-[13px] text-muted">
                {instance.active} actief van {instance.total} workflows
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function WorkflowRow({ wf, now }: { wf: N8nWorkflow; now: Date }) {
  const run = runStatus(wf.lastStatus);
  const when = ago(wf.lastStartedAt, now);
  return (
    <li className="flex items-start gap-3 py-3">
      <Dot tone={run.tone} />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-[15px] font-medium leading-snug">
          {wf.url ? (
            <a
              href={wf.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1 hover:underline"
            >
              <span className="truncate">{wf.name}</span>
              <IconExternal width={12} height={12} className="shrink-0 text-faint" />
              <span className="sr-only">(opent in een nieuw tabblad)</span>
            </a>
          ) : (
            wf.name
          )}
          <span className="text-xs font-normal text-faint">{wf.instance}</span>
        </p>
        {wf.total > 0 ? (
          <p className="mt-0.5 text-[13px] text-muted">
            {wf.success} van {wf.total} recente uitvoeringen gelukt
          </p>
        ) : null}
      </div>
      <div className="shrink-0 text-right text-[13px] leading-snug">
        <p className={cx("font-medium", toneText[run.tone])}>{run.label}</p>
        {when ? <p className="text-faint">{when}</p> : null}
      </div>
    </li>
  );
}

export async function N8nPanel() {
  const result = await loadN8nStatus();
  const now = new Date();

  if (result.state === "not-configured") {
    return (
      <div className="rounded-xl border border-dashed border-line px-5 py-8">
        <p className="font-medium">Nog niet gekoppeld</p>
        <p className="mt-2 max-w-prose text-muted">
          Zet in Vercel (Settings → Environment Variables) de variabele{" "}
          <span className="text-text">N8N_STATUS_URL</span> op het adres van je statusworkflow, bv.{" "}
          <span className="text-text">https://…/webhook/dashboard-workflows</span>, en klik op Redeploy.
        </p>
      </div>
    );
  }

  if (result.state === "error") {
    return (
      <div className="rounded-2xl border border-bad/40 bg-panel px-5 py-5">
        <p className="font-medium text-bad">Geen gegevens</p>
        <p className="mt-1 text-muted">{result.detail}</p>
      </div>
    );
  }

  const { status } = result;
  const { active, inactive } = splitWorkflows(status.workflows);
  const failing = active.filter((w) => w.lastStatus === "error" || w.lastStatus === "crashed");

  return (
    <div className="space-y-10">
      <section aria-label="Overzicht">
        <p className="text-[15px] text-muted">
          <span className="text-text">{active.length}</span> actief van{" "}
          <span className="text-text">{status.workflows.length}</span> workflows
          {" · "}
          <span className={status.errors24h > 0 ? "text-bad" : "text-text"}>
            {status.errors24h}
          </span>{" "}
          {status.errors24h === 1 ? "fout" : "fouten"} laatste 24 u
          {failing.length > 0 ? (
            <>
              {" · "}
              <span className="text-bad">{failing.length} met mislukte laatste run</span>
            </>
          ) : null}
        </p>
        {status.generatedAt ? (
          <p className="mt-1 text-xs text-faint">Gecontroleerd om {formatTime(status.generatedAt)}</p>
        ) : null}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {status.instances.map((i) => (
            <InstanceCard key={i.key} instance={i} />
          ))}
        </div>
      </section>

      <section aria-labelledby="actief-titel">
        <h2 id="actief-titel" className="mb-1 text-lg font-semibold">
          Actieve workflows
          <span className="ml-2 text-base font-normal text-faint">{active.length}</span>
        </h2>
        {active.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-muted">
            Geen actieve workflows.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {active.map((w) => (
              <WorkflowRow key={`${w.instance}-${w.id}`} wf={w} now={now} />
            ))}
          </ul>
        )}
      </section>

      {status.feed.length > 0 ? (
        <section aria-labelledby="recent-titel">
          <h2 id="recent-titel" className="mb-1 text-lg font-semibold">
            Laatste uitvoeringen
          </h2>
          <ul className="divide-y divide-line">
            {status.feed.map((f, index) => {
              const run = runStatus(f.status);
              return (
                <li key={`${f.time}-${index}`} className="flex items-start gap-3 py-2.5">
                  <Dot tone={run.tone} />
                  <p className="min-w-0 flex-1 truncate text-[14px]">
                    {f.name} <span className="text-xs text-faint">{f.instance}</span>
                  </p>
                  <p className="shrink-0 text-right text-[13px]">
                    <span className={toneText[run.tone]}>{run.label}</span>
                    <span className="ml-2 text-faint">{formatDateTime(f.time)}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {inactive.length > 0 ? (
        <details className="group/inactive">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-muted hover:text-text [&::-webkit-details-marker]:hidden">
            <IconChevron
              width={16}
              height={16}
              className="transition-transform group-open/inactive:rotate-90"
            />
            Niet actief
            <span className="font-normal text-faint">{inactive.length}</span>
          </summary>
          <ul className="mt-1 divide-y divide-line">
            {inactive.map((w) => (
              <WorkflowRow key={`${w.instance}-${w.id}`} wf={w} now={now} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

export function N8nPanelSkeleton() {
  return (
    <div className="space-y-3" aria-busy="true">
      <p className="animate-pulse text-muted">Workflows ophalen…</p>
      <div className="h-24 animate-pulse card rounded-2xl border border-line bg-panel" />
    </div>
  );
}
