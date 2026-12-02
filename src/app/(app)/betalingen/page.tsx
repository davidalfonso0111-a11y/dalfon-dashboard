import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { loadPayments } from "@/lib/payments/data";
import { formatEuro, groupPayments, monthlyRecurringCents } from "@/lib/payments/logic";
import { todayISO } from "@/lib/dates";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { AddPaymentForm } from "@/components/payments/add-payment-form";
import { PaymentSections } from "@/components/payments/payment-sections";

export const metadata: Metadata = { title: "Betalingen" };

export default async function PaymentsPage() {
  await requireFeature("payments");
  const today = todayISO();
  const result = await loadPayments();
  const groups = result.ok ? groupPayments(result.data, today) : null;
  const monthly = result.ok ? monthlyRecurringCents(result.data) : 0;

  return (
    <>
      <PageHeader eyebrow="Verdienen" title="Betalingen">
        Abonnementen en rekeningen die je in het oog wilt houden.
        {monthly > 0 ? ` Terugkerend gemiddeld ${formatEuro(monthly)} per maand.` : ""}
      </PageHeader>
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
