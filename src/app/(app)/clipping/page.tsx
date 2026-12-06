import type { Metadata } from "next";
import { Suspense } from "react";
import { requireFeature } from "@/lib/auth";
import { formatDayMonth, todayISO } from "@/lib/dates";
import { loadClipping } from "@/lib/clipping/data";
import {
  CAMPAIGN_STATUS_LABEL,
  PLATFORMS,
  PLATFORM_COLOR,
  PLATFORM_LABEL,
  clipStats,
  summarizeCampaigns,
  totalEstimated,
  viewsByPlatform,
  weeklyViews,
  type Platform,
} from "@/lib/clipping/logic";
import { formatEuro, monthsBySource } from "@/lib/finance/logic";
import { formatSignedEuro, monthLabel } from "@/lib/ledger/logic";
import { PageHeader, cx } from "@/components/ui";
import { PeriodFilter } from "@/components/period-filter";
import { PERIOD_PHRASE, inRange, parsePeriod, periodHref, periodRange } from "@/lib/period";
import { compactNumber } from "@/components/charts/format";
import { LoadError } from "@/components/load-error";
import { IconExternal } from "@/components/icons";
import { BarList, LinkTabs, Panel, ProgressBar, StatTile } from "@/components/charts/widgets";
import { BarChart } from "@/components/charts/bar-chart";
import { StackedBarChart } from "@/components/charts/stacked-bar-chart";
import { AiClipperFeed, AiClipperFeedPending } from "@/components/clipping/ai-clipper-feed";
import { AddCampaignForm, AddClipForm, CampaignActions, ClipRow, PayoutForm } from "@/components/clipping/forms";

export const metadata: Metadata = { title: "AI Clipper" };

const STUDIO_URL = "https://davidalfonso0111-a11y.github.io/aiclipper/studio/";
const num = new Intl.NumberFormat("nl-BE");
const compact = { format: compactNumber };

export default async function ClippingPage({
  searchParams,
}: {
  searchParams: Promise<{ platform?: string; periode?: string }>;
}) {
  await requireFeature("clipping");
  const params = await searchParams;
  const raw = params.platform;
  // Standaard alles: dan blijven al je clips in de lijst staan.
  const period = parsePeriod(params.periode, "alles");
  const phrase = PERIOD_PHRASE[period];
  const platform: Platform | "all" = (PLATFORMS as readonly string[]).includes(raw ?? "") ? (raw as Platform) : "all";
  const today = todayISO();
  const result = await loadClipping();

  const header = (
    <PageHeader
      eyebrow="Verdienen"
      title="AI Clipper"
      actions={
        <a
          href={STUDIO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong bg-panel px-3.5 text-sm font-medium hover:border-accent"
        >
          Clipper Studio <IconExternal width={16} height={16} />
        </a>
      }
    >
      Al je clips, views, campagnes en uitbetalingen op één plek. Werk views bij met het potlood, uitbetalingen komen
      automatisch in Financiën.
    </PageHeader>
  );

  if (!result.ok) {
    return (
      <>
        {header}
        <LoadError what="Je clips" />
      </>
    );
  }

  const { campaigns, clips: allClips, payouts: allPayouts } = result.data;
  const range = periodRange(period, today);
  const clips = allClips.filter((c) => inRange(c.posted_on, range));
  const payouts = allPayouts.filter((p) => inRange(p.entry_date, range));
  const stats = clipStats(clips, today);
  const allStats = clipStats(allClips, today);
  const summaries = summarizeCampaigns(campaigns, allClips);
  const estimated = totalEstimated(summaries);
  const received = payouts.reduce((s, p) => s + p.amount_cents, 0);
  const receivedAll = allPayouts.reduce((s, p) => s + p.amount_cents, 0);
  const perPlatform = viewsByPlatform(clips);
  const weeks = weeklyViews(allClips, today, 12);
  const months = monthsBySource(allPayouts, today.slice(0, 7), 12);
  const campaignName = new Map(campaigns.map((c) => [c.id, c.name]));
  const shown = platform === "all" ? clips : clips.filter((c) => c.platform === platform);
  const counts = Object.fromEntries(PLATFORMS.map((p) => [p, clips.filter((c) => c.platform === p).length]));

  return (
    <>
      {header}

      <PeriodFilter path="/clipping" active={period} fallback="alles" keep={{ platform: platform === "all" ? undefined : platform }} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5 [&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1">
        <StatTile hero label={`Views ${phrase}`} value={compact.format(stats.views)} sub={`${num.format(stats.clips)} clips gepost`} />
        <StatTile label="Views deze maand" value={compact.format(allStats.viewsThisMonth)} sub={`${allStats.clipsThisMonth} clips gepost`} />
        <StatTile label={`Ontvangen ${phrase}`} value={formatEuro(received)} tone={received > 0 ? "ok" : "default"} sub={`in totaal ${formatEuro(receivedAll)}`} />
        <StatTile label="Geschat (campagnes)" value={formatEuro(estimated)} sub="views × tarief" />
        <StatTile label="Engagement" value={`${stats.engagementPct.toLocaleString("nl-BE")}%`} sub={`gem. ${compact.format(stats.avgViews)} views/clip`} />
      </div>

      <Suspense fallback={<AiClipperFeedPending />}>
        <AiClipperFeed from={range.from} to={range.to} />
      </Suspense>

      <div className="mb-6 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Views per week" eyebrow="Laatste 12 weken, op postdatum">
          {allClips.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">Voeg je eerste clip toe om de grafiek te zien.</p>
          ) : (
            <StackedBarChart
              label="Views per week per platform"
              kind="count"
              series={PLATFORMS.map((p) => ({ key: p, label: PLATFORM_LABEL[p], fill: PLATFORM_COLOR[p].fill, dot: PLATFORM_COLOR[p].bg }))}
              rows={weeks.map((w) => ({ label: formatDayMonth(w.week), long: `Week van ${formatDayMonth(w.week)}`, values: w.values }))}
            />
          )}
        </Panel>
        <Panel title="Per platform" eyebrow={`Views ${phrase}`}>
          {perPlatform.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">Nog geen clips.</p>
          ) : (
            <BarList
              items={perPlatform.map((p) => ({
                key: p.platform,
                label: PLATFORM_LABEL[p.platform],
                sub: `${p.clips} clips`,
                value: p.views,
                display: num.format(p.views),
                bar: PLATFORM_COLOR[p.platform].bg,
              }))}
            />
          )}
        </Panel>
      </div>

      <div className="mb-10 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Panel title="Uitbetalingen per maand" eyebrow="Clipping-inkomsten">
          <BarChart
            label="Clipping-uitbetalingen per maand"
            kind="eur"
            tone="signed"
            data={months.map((m) => ({ label: monthLabel(m.month).slice(0, 3), long: monthLabel(m.month), value: m.net.clipping }))}
          />
        </Panel>
        <Panel title="Uitbetaling ontvangen" eyebrow="Boeken">
          <PayoutForm today={today} />
          {payouts.length > 0 ? (
            <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
              {payouts.slice(0, 5).map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">
                    <span className="text-faint">{formatDayMonth(p.entry_date)}</span> · {p.description}
                  </span>
                  <span className={cx("shrink-0 font-semibold tabular-nums", p.amount_cents > 0 ? "text-ok" : "")}>
                    {formatSignedEuro(p.amount_cents)}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </Panel>
      </div>

      <section aria-labelledby="campagnes-titel" className="mb-10">
        <h2 id="campagnes-titel" className="mb-3 font-display text-lg font-bold">
          Campagnes <span className="ml-1 text-base font-normal text-faint">{campaigns.length}</span>
        </h2>
        {summaries.length > 0 ? (
          <ul className="mb-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {summaries.map((c) => (
              <li key={c.id} className={cx("min-w-0 card rounded-2xl border border-line bg-panel p-4", c.status === "active" && "card-hero")}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">{CAMPAIGN_STATUS_LABEL[c.status]}</p>
                    <p className="break-words font-display font-bold">
                      {c.url ? (
                        <a href={c.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
                          {c.name}
                        </a>
                      ) : (
                        c.name
                      )}
                    </p>
                  </div>
                  <CampaignActions campaign={c} />
                </div>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
                  <div>
                    <dt className="text-xs text-faint">Clips</dt>
                    <dd className="font-semibold tabular-nums">{c.clips}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-faint">Views</dt>
                    <dd className="font-semibold tabular-nums">{compact.format(c.views)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-faint">Geschat</dt>
                    <dd className="font-semibold tabular-nums">{c.rate_cents ? formatEuro(c.estimatedCents) : "—"}</dd>
                  </div>
                </dl>
                {c.rate_cents ? (
                  <p className="mt-2 text-xs text-faint">{formatEuro(c.rate_cents)} per 1.000 views</p>
                ) : null}
                {c.budgetUsedPct !== null ? (
                  <div className="mt-2">
                    <ProgressBar value={c.budgetUsedPct} className="!h-1.5" />
                    <p className="mt-1 text-[11px] text-faint">
                      {c.budgetUsedPct}% van budget {formatEuro(c.budget_cents ?? 0)}
                    </p>
                  </div>
                ) : null}
                {c.note ? <p className="mt-2 text-xs text-muted">{c.note}</p> : null}
              </li>
            ))}
          </ul>
        ) : null}
        <AddCampaignForm />
      </section>

      <section aria-labelledby="clips-titel">
        <h2 id="clips-titel" className="mb-3 font-display text-lg font-bold">
          Clips
        </h2>
        <div className="mb-4">
          <AddClipForm campaigns={campaigns} today={today} />
        </div>
        <LinkTabs
          active={platform}
          tabs={[
            { id: "all", label: "Alle", href: periodHref("/clipping", period, {}, "alles"), count: clips.length },
            ...PLATFORMS.filter((p) => counts[p] > 0).map((p) => ({
              id: p,
              label: PLATFORM_LABEL[p],
              href: periodHref("/clipping", period, { platform: p }, "alles"),
              count: counts[p],
            })),
          ]}
        />
        {shown.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">
            {allClips.length === 0 ? "Nog geen clips. Voeg hierboven je eerste clip toe." : `Geen clips gepost ${phrase}.`}
          </p>
        ) : (
          <ul className="divide-y divide-line card rounded-2xl border border-line bg-panel px-4">
            {shown.slice(0, 200).map((clip) => (
              <ClipRow
                key={clip.id}
                clip={clip}
                campaigns={campaigns}
                today={today}
                campaignName={clip.campaign_id ? (campaignName.get(clip.campaign_id) ?? null) : null}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
