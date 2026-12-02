import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { canUse } from "@/lib/auth-rules";
import { loadPayments } from "@/lib/payments/data";
import { formatEuro, groupPayments, monthlyRecurringCents, upcomingCost } from "@/lib/payments/logic";
import { loadLedger } from "@/lib/ledger/data";
import { CATEGORY_LABEL, totalsByCategory, totalsOf } from "@/lib/ledger/logic";
import { todayISO } from "@/lib/dates";
import { PERIOD_AHEAD_PHRASE, PERIOD_PHRASE, inRange, parsePeriod, periodEnd, periodRange } from "@/lib/period";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { AddPaymentForm } from "@/components/payments/add-payment-form";
import { PaymentSections } from "@/components/payments/payment-sections";
import { PeriodFilter } from "@/components/period-filter";
import { BarList, Panel, StatTile } from "@/components/charts/widgets";

export const metadata: Metadata = { title: "Betalingen" };

const BARS = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"];

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const user = await requireFeature("payments");
  const period = parsePeriod((await searchParams).periode);
  const today = todayISO();
  const range = periodRange(period, today);
  const end = periodEnd(period, today);
  const [result, ledger] = await Promise.all([loadPayments(), canUse(user, "accounting") ? loadLedger() : null]);
  const all = result.ok ? groupPayments(result.data, today) : null;
  // Te laat en binnenkort altijd tonen; de rest alleen als de vervaldag in de gekozen periode valt.
  const groups = all ? { ...all, later: all.later.filter((p) => p.due_date <= end) } : null;
  const monthly = result.ok ? monthlyRecurringCents(result.data) : 0;
  const upcoming = result.ok ? upcomingCost(result.data, end) : null;

  const spent = ledger?.ok ? ledger.data.filter((e) => e.amount_cents < 0 && inRange(e.entry_date, range)) : null;
  const spentTotal = spent ? totalsOf(spent).expenses : 0;
  const byCategory = spent ? totalsByCategory(spent) : [];

  return (
    <>
      <PageHeader eyebrow="Verdienen" title="Betalingen">
        Abonnementen en rekeningen die je in het oog wilt houden.
        {monthly > 0 ? ` Terugkerend gemiddeld ${formatEuro(monthly)} per maand.` : ""}
      </PageHeader>

      <PeriodFilter path="/betalingen" active={period} />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3 [&>*:last-child:nth-child(odd)]:col-span-2 lg:[&>*:last-child:nth-child(odd)]:col-span-1">
        {upcoming ? (
          <StatTile
            hero
            label={`Nog te betalen ${PERIOD_AHEAD_PHRASE[period]}`}
            value={formatEuro(upcoming.cents)}
            sub={`${upcoming.count} ${upcoming.count === 1 ? "betaling" : "betalingen"}${upcoming.unknown ? ` · ${upcoming.unknown} zonder bedrag` : ""}`}
          />
        ) : null}
        {spent ? (
          <StatTile
            label={`Uitgegeven ${PERIOD_PHRASE[period]}`}
            value={formatEuro(Math.abs(spentTotal))}
            tone={spentTotal < 0 ? "bad" : "default"}
            href="/boekhouding"
            sub={`${spent.length} ${spent.length === 1 ? "uitgave" : "uitgaven"} in de Boekhouding`}
          />
        ) : null}
        {monthly > 0 ? <StatTile label="Vaste kosten per maand" value={formatEuro(monthly)} sub="gemiddeld, terugkerend" /> : null}
      </div>

      {spent && byCategory.length > 0 ? (
        <Panel title="Uitgaven per categorie" eyebrow={PERIOD_PHRASE[period]} className="mb-6">
          <BarList
            items={byCategory.map((c, i) => ({
              key: c.category,
              label: CATEGORY_LABEL[c.category],
              value: Math.abs(c.expenses),
              display: formatEuro(Math.abs(c.expenses)),
              sub: `${c.count}×`,
              bar: BARS[i % BARS.length],
            }))}
          />
        </Panel>
      ) : null}

      <div className="mb-8">
        <AddPaymentForm />
        <p className="mt-2 px-1 text-xs text-muted">
          Vink een terugkerende betaling af en ze komt automatisch terug op dezelfde dag van de volgende
          maand (of het volgende jaar). Verwijder ze om ze helemaal te stoppen.
        </p>
      </div>
      {groups ? (
        <PaymentSections groups={groups} today={today} />
      ) : (
        <LoadError what="Je betalingen" />
      )}
    </>
  );
}
