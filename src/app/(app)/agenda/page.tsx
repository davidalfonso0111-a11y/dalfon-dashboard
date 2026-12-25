import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { loadAgenda, loadUpcoming } from "@/lib/agenda/data";
import { groupByDay, monthTitle, parseDay, parseMonth, shiftMonth, timeInBrussels, dateInBrussels } from "@/lib/agenda/logic";
import { formatLongDate, formatShortDate, todayISO } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { MonthGrid } from "@/components/agenda/month-grid";
import { DayItemRow } from "@/components/agenda/event-row";
import { EventForm } from "@/components/agenda/event-form";

export const metadata: Metadata = { title: "Agenda" };

const navLink =
  "inline-flex h-10 items-center rounded-lg border border-line px-3 text-sm text-muted hover:border-line-strong hover:text-text";

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string; d?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const today = todayISO();
  const month = parseMonth(params.m, today);
  // Zonder gekozen dag: vandaag als we in die maand zitten, anders de eerste van de maand.
  const picked = parseDay(params.d);
  const selected = picked && picked.startsWith(month) ? picked : today.startsWith(month) ? today : `${month}-01`;

  const [agenda, upcoming] = await Promise.all([loadAgenda(month), loadUpcoming(today)]);
  const byDay = agenda.ok ? groupByDay(agenda.data.events, agenda.data.deadlines) : new Map();
  const dayItems = byDay.get(selected) ?? [];

  return (
    <>
      <PageHeader
        eyebrow="Werk"
        title="Agenda"
        actions={
          <>
            <Link href={`/agenda?m=${shiftMonth(month, -1)}`} className={navLink} aria-label="Vorige maand">
              ←
            </Link>
            <a href="/api/agenda-export" download className={navLink}>
              Exporteren
            </a>
            <Link href="/agenda" className={navLink}>
              Vandaag
            </Link>
            <Link href={`/agenda?m=${shiftMonth(month, 1)}`} className={navLink} aria-label="Volgende maand">
              →
            </Link>
          </>
        }
      >
        Je afspraken, herinneringen en taakdeadlines. Deadlines komen vanzelf uit je taken. Via Telegram kun je hier ook
        iets aan toevoegen.
      </PageHeader>

      <h2 className="mb-3 font-display text-xl font-bold capitalize">{monthTitle(month)}</h2>

      {agenda.ok ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <MonthGrid month={month} today={today} selected={selected} byDay={byDay} />

          <div className="space-y-6">
            <section aria-labelledby="dag-titel">
              <h3 id="dag-titel" className="mb-3 text-[15px] font-semibold capitalize">
                {formatLongDate(selected)}
              </h3>
              {dayItems.length === 0 ? (
                <p className="text-sm text-muted">Niets gepland op deze dag.</p>
              ) : (
                <ul className="space-y-2">
                  {dayItems.map((item: (typeof dayItems)[number]) => (
                    <DayItemRow
                      key={item.type === "event" ? item.event.id : item.deadline.id}
                      item={item}
                      date={selected}
                    />
                  ))}
                </ul>
              )}
            </section>

            <section aria-labelledby="nieuw-titel" className="rounded-2xl border border-line bg-panel p-4">
              <h3 id="nieuw-titel" className="mb-3 text-[15px] font-semibold">
                Nieuw op {formatShortDate(selected, today)}
              </h3>
              <EventForm key={selected} date={selected} />
            </section>

            {upcoming.ok ? (
              <section aria-labelledby="binnenkort-titel">
                <h3 id="binnenkort-titel" className="mb-3 text-[15px] font-semibold">
                  Binnenkort
                </h3>
                {upcoming.data.events.length + upcoming.data.deadlines.length === 0 ? (
                  <p className="text-sm text-muted">Niets in de komende tijd.</p>
                ) : (
                  <ul className="space-y-1.5 text-sm">
                    {upcoming.data.events.map((e) => (
                      <li key={e.id} className="flex gap-2">
                        <span className="w-24 shrink-0 text-muted">
                          {formatShortDate(dateInBrussels(e.starts_at), today)}
                          {e.all_day ? "" : ` ${timeInBrussels(e.starts_at)}`}
                        </span>
                        <span className="truncate">{e.title}</span>
                      </li>
                    ))}
                    {upcoming.data.deadlines.map((t) => (
                      <li key={t.id} className="flex gap-2">
                        <span className="w-24 shrink-0 text-muted">{formatShortDate(t.due_date, today)}</span>
                        <span className="truncate">
                          <span className="text-warn">Deadline:</span> {t.title}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ) : null}
          </div>
        </div>
      ) : (
        <LoadError what="Je agenda" />
      )}
    </>
  );
}
