import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { loadTasks } from "@/lib/tasks/data";
import { groupTasks, openCount } from "@/lib/tasks/logic";
import { formatLongDate, todayISO } from "@/lib/dates";

import { N8nSummary, ProjectStatus } from "@/components/overview/system-status";
import { ForexSection, ForexSkeleton } from "@/components/forex/forex-section";
import { TaskSections } from "@/components/tasks/task-sections";
import { LoadError } from "@/components/load-error";
import { PageHeader } from "@/components/ui";
import { PaymentRow } from "@/components/payments/payment-row";
import { loadPayments } from "@/lib/payments/data";
import { dueSoon, SOON_DAYS } from "@/lib/payments/logic";
import { loadTodaySettings } from "@/lib/today-layout/data";
import { loadExpiringCount } from "@/lib/credentials/data";
import { visibleSections, type SectionId } from "@/lib/today-layout/logic";
import { TodayAgenda, UrgentMails } from "@/components/overview/today-blocks";

export const metadata: Metadata = { title: "Overzicht" };

export default async function TodayPage() {
  const user = await requireUser();
  const today = todayISO();
  // Alleen laden en tonen wat deze gebruiker mag gebruiken. Alles tegelijk, dat scheelt wachten.
  const [result, paymentsResult, settings, expiring] = await Promise.all([
    canUse(user, "tasks") ? loadTasks(0) : null,
    canUse(user, "payments") ? loadPayments() : null,
    loadTodaySettings(),
    user.isAdmin ? loadExpiringCount() : 0,
  ]);
  const groups = result?.ok ? groupTasks(result.data, today) : null;
  const upcoming = paymentsResult?.ok ? dueSoon(paymentsResult.data, today) : null;
  const { order: fullOrder, impacts } = settings;
  const order = visibleSections(fullOrder, user);

  const sections: Record<SectionId, React.ReactNode> = {
    agenda: order.includes("agenda") ? (
      <Suspense fallback={<div className="skeleton h-32 rounded-2xl" />}>
        <TodayAgenda today={today} />
      </Suspense>
    ) : null,
    mails: order.includes("mails") ? (
      <Suspense fallback={<div className="skeleton h-32 rounded-2xl" />}>
        <UrgentMails />
      </Suspense>
    ) : null,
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
              <PaymentRow key={p.id} payment={p} today={today} compact hideAmount />
            ))}
          </ul>
        )}
      </section>
    ),
  };

  return (
    <>
      <PageHeader
        eyebrow="Overzicht"
        title="Vandaag"
        actions={
          <Link href="/instellingen" className="press inline-flex h-10 items-center rounded-lg border border-line-strong px-4 text-sm font-medium text-muted hover:border-accent hover:text-text">
            Indeling aanpassen
          </Link>
        }
      >
        <span className="first-letter:uppercase">{formatLongDate(today)}</span> · wat vandaag je aandacht vraagt.
      </PageHeader>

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
      {user.isAdmin || canUse(user, "projects") ? (
        <section aria-labelledby="draait-titel" className="card mb-10 rounded-2xl border border-line bg-panel px-4 py-3">
          <h2 id="draait-titel" className="text-lg font-semibold">
            Draait alles?
          </h2>
          {user.isAdmin ? (
            <Suspense fallback={<p className="py-2 text-sm text-muted">n8n controleren…</p>}>
              <N8nSummary />
            </Suspense>
          ) : null}
          {canUse(user, "projects") ? (
            <Suspense fallback={<p className="py-2 text-sm text-muted">Projecten controleren…</p>}>
              <ProjectStatus />
            </Suspense>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-10 xl:grid-cols-2 [&>*]:min-w-0">
        {order.map((id) => (
          <div key={id}>{sections[id]}</div>
        ))}
      </div>

    </>
  );
}
