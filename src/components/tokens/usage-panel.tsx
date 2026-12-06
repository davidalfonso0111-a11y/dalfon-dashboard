import { loadOpenAiCosts } from "@/lib/usage/openai";
import { loadTavilyUsage } from "@/lib/usage/tavily";
import { formatUsdAmount, usagePercent } from "@/lib/usage/logic";
import { cx } from "@/components/ui";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="card rounded-2xl border border-line bg-panel p-4">
      <h3 className="mb-2 text-[15px] font-semibold">{title}</h3>
      {children}
    </div>
  );
}

function NotConfigured({ variable, hint }: { variable: string; hint: string }) {
  return (
    <p className="text-sm text-muted">
      Niet ingesteld. Zet <code className="rounded bg-raised px-1 text-[13px]">{variable}</code> in Vercel ({hint}).
    </p>
  );
}

export async function UsagePanel() {
  const [tavily, openai] = await Promise.all([loadTavilyUsage(), loadOpenAiCosts()]);

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <Card title="Tavily">
        {tavily.state === "not-configured" ? (
          <NotConfigured variable="TAVILY_API_KEY" hint="je Tavily-sleutel" />
        ) : tavily.state === "error" ? (
          <p role="alert" className="text-sm text-bad-text">{tavily.detail}</p>
        ) : (
          (() => {
            const { used, limit, plan, search, extract } = tavily.usage;
            const pct = usagePercent(used, limit);
            return (
              <>
                <p className="text-2xl font-semibold tabular-nums">
                  {used.toLocaleString("nl-BE")}
                  {limit ? <span className="text-base font-normal text-muted"> / {limit.toLocaleString("nl-BE")} credits</span> : " credits"}
                </p>
                {pct !== null ? (
                  <>
                    <div
                      className="mt-2 h-2 overflow-hidden rounded-full bg-raised"
                      role="progressbar"
                      aria-valuenow={pct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label="Tavily-credits gebruikt"
                    >
                      <div
                        className={cx("h-full rounded-full", pct >= 90 ? "bg-bad" : pct >= 75 ? "bg-warn" : "bg-accent")}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {pct}% gebruikt, nog {(limit! - used).toLocaleString("nl-BE")} over
                    </p>
                  </>
                ) : null}
                <p className="mt-2 text-xs text-faint">
                  Zoeken {search.toLocaleString("nl-BE")} · Pagina lezen {extract.toLocaleString("nl-BE")}
                  {plan ? ` · Plan ${plan}` : ""}
                </p>
              </>
            );
          })()
        )}
      </Card>

      <Card title="OpenAI">
        {openai.state === "not-configured" ? (
          <NotConfigured variable="OPENAI_ADMIN_KEY" hint="een admin-sleutel sk-admin-…" />
        ) : openai.state === "error" ? (
          <p role="alert" className="text-sm text-bad-text">{openai.detail}</p>
        ) : (
          <>
            <p className="text-2xl font-semibold tabular-nums">{formatUsdAmount(openai.usd)}</p>
            <p className="mt-1 text-sm text-muted">Kosten sinds de 1e van deze maand (alle projecten samen).</p>
            <p className="mt-2 text-xs text-faint">OpenAI werkt de kosten met wat vertraging bij.</p>
          </>
        )}
      </Card>
    </div>
  );
}

export function UsagePanelSkeleton() {
  return (
    <div className="grid gap-3 md:grid-cols-2" aria-busy="true">
      <div className="h-28 animate-pulse card rounded-2xl border border-line bg-panel" />
      <div className="h-28 animate-pulse card rounded-2xl border border-line bg-panel" />
    </div>
  );
}
