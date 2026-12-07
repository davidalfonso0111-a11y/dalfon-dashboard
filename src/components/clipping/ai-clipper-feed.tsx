import { loadAiClips } from "@/lib/aiclipper/client";
import { AI_STAGE_LABEL, AI_STATUS_LABEL, aiClipStats, type AiClip } from "@/lib/aiclipper/rules";
import { formatDayMonth } from "@/lib/dates";
import { compactNumber } from "@/components/charts/format";
import { IconExternal } from "@/components/icons";
import { cx } from "@/components/ui";

const usd = new Intl.NumberFormat("nl-BE", { style: "currency", currency: "USD" });

function statusOf(clip: AiClip): { label: string; tone: string } {
  if (clip.stage && clip.stage !== "done") {
    if (clip.stage === "failed") return { label: AI_STAGE_LABEL.failed, tone: "bg-bad/15 text-bad-text" };
    return { label: `${AI_STAGE_LABEL[clip.stage]} ${clip.progress}%`, tone: "bg-warn/15 text-warn" };
  }
  if (clip.status === "posted") return { label: AI_STATUS_LABEL.posted, tone: "bg-ok/15 text-ok" };
  if (clip.status === "failed" || clip.status === "rejected") return { label: AI_STATUS_LABEL[clip.status], tone: "bg-bad/15 text-bad-text" };
  if (clip.status) return { label: AI_STATUS_LABEL[clip.status], tone: "bg-raised text-muted" };
  return { label: "Klaar", tone: "bg-raised text-muted" };
}

function Shell({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <section aria-labelledby="ai-clips-titel" className="mb-10">
      <h2 id="ai-clips-titel" className="mb-3 font-display text-lg font-bold">
        Uit je AI Clipper {count !== undefined ? <span className="ml-1 text-base font-normal text-faint">{count}</span> : null}
      </h2>
      {children}
    </section>
  );
}

/** Live alle clips uit je AI Clipper (n8n), ververst vanzelf elke 10 seconden. Alleen lezen. */
export async function AiClipperFeed({ from, to }: { from: string | null; to: string | null }) {
  const result = await loadAiClips();
  if (result.state === "off" && result.detail === "Alleen voor de beheerder") return null;
  if (result.state !== "ok") {
    return (
      <Shell>
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-sm text-muted">{result.detail}</p>
      </Shell>
    );
  }

  const clips = result.clips.filter((c) => !c.date || ((!from || c.date >= from) && (!to || c.date <= to)));
  const stats = aiClipStats(clips);

  return (
    <Shell count={clips.length}>
      <dl className="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[
          { label: "Clips", value: String(stats.clips) },
          { label: "Gepost", value: String(stats.posted) },
          { label: "Views", value: compactNumber(stats.views) },
          { label: "Verdiend", value: usd.format(stats.earningsUsdCents / 100) },
        ].map((t) => (
          <div key={t.label} className="card rounded-2xl border border-line bg-panel px-3 py-2">
            <dt className="text-[11px] uppercase tracking-wider text-faint">{t.label}</dt>
            <dd className="font-display text-lg font-bold tabular-nums">{t.value}</dd>
          </div>
        ))}
      </dl>
      {stats.inProgress > 0 ? <p className="mb-2 text-xs text-warn">{stats.inProgress} clip(s) worden nu gemaakt.</p> : null}

      {clips.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-muted">
          Geen clips uit je AI Clipper in deze periode.
        </p>
      ) : (
        <ul className="divide-y divide-line card rounded-2xl border border-line bg-panel px-4">
          {clips.slice(0, 100).map((clip) => {
            const s = statusOf(clip);
            const link = clip.postUrl ?? clip.clipUrl;
            return (
              <li key={clip.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3">
                <div className="min-w-0 flex-1">
                  <p className="break-words text-[15px]">
                    {link ? (
                      <a href={link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:underline">
                        {clip.title}
                        <IconExternal width={12} height={12} className="shrink-0" />
                        <span className="sr-only">(opent in een nieuw tabblad)</span>
                      </a>
                    ) : (
                      clip.title
                    )}
                  </p>
                  <p className="text-xs text-faint">
                    {[
                      clip.date ? formatDayMonth(clip.date) : null,
                      clip.platform,
                      clip.campaign,
                      clip.viralScore !== null ? `viral ${clip.viralScore}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span className="text-sm tabular-nums text-muted">{compactNumber(clip.views)} views</span>
                {clip.earningsUsdCents > 0 ? (
                  <span className="text-sm font-semibold tabular-nums text-ok">{usd.format(clip.earningsUsdCents / 100)}</span>
                ) : null}
                <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors duration-500", s.tone)}>{s.label}</span>
                {clip.stage && clip.stage !== "done" && clip.stage !== "failed" ? (
                  <div
                    className="h-1 w-full overflow-hidden rounded-full bg-raised"
                    role="progressbar"
                    aria-label={`${clip.title}: ${clip.progress}%`}
                    aria-valuenow={clip.progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className="live-bar h-full rounded-full bg-warn" style={{ width: `${Math.max(4, clip.progress)}%` }} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-2 text-xs text-faint">Live uit je AI Clipper: nieuwe clips en de voortgang verschijnen vanzelf. Aanpassen doe je in de Clipper Studio.</p>
    </Shell>
  );
}

export function AiClipperFeedPending() {
  return (
    <Shell>
      <div aria-busy="true" aria-label="Clips ophalen uit je AI Clipper" className="space-y-2">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-14 rounded-xl" />
          ))}
        </div>
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-12 rounded-xl" />
        ))}
      </div>
    </Shell>
  );
}
