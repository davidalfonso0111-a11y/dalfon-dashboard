import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { loadTasks } from "@/lib/tasks/data";
import { groupTasks, openCount } from "@/lib/tasks/logic";
import { TIME_ZONE, formatLongDate, todayISO } from "@/lib/dates";
import { greeting } from "@/lib/overview/logic";
import { parsePeriod } from "@/lib/period";

import { StatusPanelSkeleton } from "@/components/status-panel";
import { StatusSection } from "@/components/status-section";
import { ForexSection, ForexSkeleton } from "@/components/forex/forex-section";
import { TaskSections } from "@/components/tasks/task-sections";
import { LoadError } from "@/components/load-error";
import { PaymentRow } from "@/components/payments/payment-row";
import { loadPayments } from "@/lib/payments/data";
import { dueSoon, SOON_DAYS } from "@/lib/payments/logic";
import { loadTodaySettings } from "@/lib/today-layout/data";
import { loadExpiringCount } from "@/lib/credentials/data";
import { visibleSections, type SectionId } from "@/lib/today-layout/logic";
import { OverviewDashboard, OverviewSkeleton } from "@/components/overview/overview-dashboard";

export const metadata: Metadata = { title: "Overzicht" };

function brusselsHour(): number {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: TIME_ZONE }).format(new Date()));
}

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const user = await requireUser();
  const period = parsePeriod((await searchParams).periode);
  const today = todayISO();
  // Alleen laden en tonen wat deze gebruiker mag gebruiken.
  const result = canUse(user, "tasks") ? await loadTasks(0) : null;
  const groups = result?.ok ? groupTasks(result.data, today) : null;
  const paymentsResult = canUse(user, "payments") ? await loadPayments() : null;
  const upcoming = paymentsResult?.ok ? dueSoon(paymentsResult.data, today) : null;
  const { order: fullOrder, impacts } = await loadTodaySettings();
  const order = visibleSections(fullOrder, user);
  const expiring = user.isAdmin ? await loadExpiringCount() : 0;

  const sections: Record<SectionId, React.ReactNode> = {
    news: (
      <Suspense fallback={<ForexSkeleton />}>
        <ForexSection impacts={impacts} />
      </Suspense>
    ),
    tasks: (
      <section aria-labelledby="taken-titel">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 id="taken-titel" className="text-lg font-semibold">
            Taken
            {groups ? (
              <span className="ml-2 text-base font-normal text-faint">
                {openCount(groups)} open
              </span>
            ) : null}
          </h2>
          <Link
            href="/taken"
            className="text-sm text-muted underline decoration-line underline-offset-4 hover:text-text"
          >
            Taken beheren
          </Link>
        </div>
        {groups ? (
          <TaskSections
            groups={groups}
            today={today}
            emptyText="Geen openstaande taken."
          />
        ) : (
          <LoadError what="Je taken" />
        )}
      </section>
    ),
    payments: (
      <section aria-labelledby="betalingen-titel">
        <div className="mb-3 flex items-baseline justify-between gap-4">
          <h2 id="betalingen-titel" className="text-lg font-semibold">
            Betalingen
            {upcoming && upcoming.length > 0 ? (
              <span className="ml-2 text-base font-normal text-faint">
                {upcoming.length} binnenkort
              </span>
            ) : null}
          </h2>
          <Link
            href="/betalingen"
            className="text-sm text-muted underline decoration-line underline-offset-4 hover:text-text"
          >
            Alle betalingen
          </Link>
        </div>
        {upcoming === null ? (
          <LoadError what="Je betalingen" />
        ) : upcoming.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line px-4 py-5 text-center text-muted">
            Geen betalingen de komende {SOON_DAYS} dagen.
          </p>
        ) : (
          <ul>
            {upcoming.map((p) => (
              <PaymentRow key={p.id} payment={p} today={today} compact />
            ))}
          </ul>
        )}
      </section>
    ),
  };

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow mb-2 first-letter:uppercase">{formatLongDate(today)}</p>
          <h1 className="font-display text-[30px] font-bold leading-tight tracking-[-0.02em]">{greeting(brusselsHour())}</h1>
          <p className="mt-1 text-muted">Alles wat je doet, op één plek.</p>
        </div>
        <Link
          href="/instellingen"
          className="text-sm text-muted underline decoration-line underline-offset-4 hover:text-text"
        >
          Indeling aanpassen
        </Link>
      </header>

      <Suspense fallback={<OverviewSkeleton />}>
        <OverviewDashboard period={period} />
      </Suspense>
      {expiring > 0 ? (
        <Link
          href="/tokens"
          className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-warn/50 bg-warn/10 px-4 py-3 text-[15px] hover:bg-warn/15"
        >
          <span>
            {expiring === 1 ? "1 sleutel is verlopen of vervalt" : `${expiring} sleutels zijn verlopen of vervallen`} binnen 14
            dagen.
          </span>
          <span className="shrink-0 text-sm text-muted underline underline-offset-4">Bekijk Tokens</span>
        </Link>
      ) : null}
      {canUse(user, "projects") ? (
        <Suspense fallback={<StatusPanelSkeleton />}>
          <StatusSection />
        </Suspense>
      ) : null}

      <div className="grid gap-10 xl:grid-cols-2 [&>*]:min-w-0">
        {order.map((id) => (
          <div key={id}>{sections[id]}</div>
        ))}
      </div>
    </>
  );
}
