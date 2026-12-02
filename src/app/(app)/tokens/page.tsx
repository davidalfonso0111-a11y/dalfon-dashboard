import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { loadCredentials } from "@/lib/credentials/data";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { UsagePanel, UsagePanelSkeleton } from "@/components/tokens/usage-panel";
import { CredentialForm } from "@/components/tokens/credential-form";
import { CredentialRow } from "@/components/tokens/credential-row";

export const metadata: Metadata = { title: "Tokens" };

export default async function TokensPage() {
  await requireAdmin();
  const today = todayISO();
  const result = await loadCredentials();

  return (
    <>
      <PageHeader eyebrow="Systeem" title="Tokens">
        Verbruik van je diensten en wanneer je sleutels vervallen. De app bewaart nooit de sleutels zelf, alleen waar
        ze staan.
      </PageHeader>

      <section aria-labelledby="verbruik-titel" className="mb-10">
        <h2 id="verbruik-titel" className="mb-3 text-sm font-medium text-muted">
          Verbruik deze maand
        </h2>
        <Suspense fallback={<UsagePanelSkeleton />}>
          <UsagePanel />
        </Suspense>
      </section>

      <section aria-labelledby="sleutels-titel">
        <h2 id="sleutels-titel" className="mb-3 text-sm font-medium text-muted">
          Sleutels en vervaldata {result.ok ? <span className="text-faint">{result.data.length}</span> : null}
        </h2>
        <CredentialForm />
        {!result.ok ? (
          <div className="mt-4">
            <LoadError what="De sleutels" />
          </div>
        ) : result.data.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">
            Nog geen sleutels. Voeg er hierboven een toe, bv. je GitHub-token met zijn vervaldatum.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {result.data.map((c) => (
              <CredentialRow key={c.id} credential={c} today={today} />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
