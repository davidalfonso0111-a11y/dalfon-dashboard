import type { Metadata } from "next";
import { requireFeature } from "@/lib/auth";
import { loadCertificates } from "@/lib/certificates/data";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { TradingTabs } from "@/components/trading/trading-tabs";
import { AddCertificateForm } from "@/components/certificates/add-certificate-form";
import { CertificateCard } from "@/components/certificates/certificate-card";

export const metadata: Metadata = { title: "Certificaten" };

export default async function CertificatesPage() {
  await requireFeature("trading");
  const result = await loadCertificates();

  return (
    <>
      <PageHeader eyebrow="Verdienen" title="Trading">Je trading-certificaten, de meest recente datum bovenaan.</PageHeader>
      <TradingTabs active="certificaten" />
      <div className="mb-8">
        <AddCertificateForm />
      </div>
      {!result.ok ? (
        <LoadError what="Je certificaten" />
      ) : result.data.length === 0 ? (
        <p className="text-sm text-muted">Nog geen certificaten. Voeg je eerste hierboven toe.</p>
      ) : (
        <ul className="space-y-3">
          {result.data.map((c) => (
            <CertificateCard key={c.id} cert={c} />
          ))}
        </ul>
      )}
    </>
  );
}
