import { cx } from "@/components/ui";
import { IconChevron } from "@/components/icons";
import {
  SOON_DAYS,
  type Payment,
  type PaymentGroups,
} from "@/lib/payments/logic";
import { PaymentRow } from "./payment-row";

function Section({
  title,
  payments,
  today,
  accent,
}: {
  title: string;
  payments: Payment[];
  today: string;
  accent?: "bad" | "warn";
}) {
  if (payments.length === 0) return null;
  return (
    <section aria-label={title} className="space-y-1">
      <h2
        className={cx(
          "flex items-baseline gap-2 px-2 text-sm font-semibold",
          accent === "bad" ? "text-bad" : accent === "warn" ? "text-warn" : "text-muted",
        )}
      >
        {title}
        <span className="font-normal text-faint">{payments.length}</span>
      </h2>
      <ul>
        {payments.map((p) => (
          <PaymentRow key={p.id} payment={p} today={today} />
        ))}
      </ul>
    </section>
  );
}

export function PaymentSections({
  groups,
  today,
}: {
  groups: PaymentGroups;
  today: string;
}) {
  const openCount = groups.overdue.length + groups.soon.length + groups.later.length;
  return (
    <div className="space-y-7">
      {openCount === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-muted">
          Nog geen betalingen. Voeg hierboven je eerste abonnement of rekening toe.
        </p>
      ) : null}
      <Section title="Te laat" payments={groups.overdue} today={today} accent="bad" />
      <Section
        title={`Binnen ${SOON_DAYS} dagen`}
        payments={groups.soon}
        today={today}
        accent="warn"
      />
      <Section title="Later" payments={groups.later} today={today} />

      {groups.paid.length > 0 ? (
        <details className="group/paid">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 px-2 text-sm font-semibold text-muted hover:text-text [&::-webkit-details-marker]:hidden">
            <IconChevron
              width={16}
              height={16}
              className="transition-transform group-open/paid:rotate-90"
            />
            Betaald (eenmalig)
            <span className="font-normal text-faint">{groups.paid.length}</span>
          </summary>
          <ul className="mt-1">
            {groups.paid.map((p) => (
              <PaymentRow key={p.id} payment={p} today={today} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
