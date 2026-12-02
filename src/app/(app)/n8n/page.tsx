import type { Metadata } from "next";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { N8nPanel, N8nPanelSkeleton } from "@/components/n8n/n8n-panel";

export const metadata: Metadata = { title: "n8n" };

export default async function N8nPage() {
  await requireAdmin();
  return (
    <>
      <PageHeader eyebrow="Systeem" title="n8n">Je workflows en hoe ze lopen. Alleen lezen.</PageHeader>
      <Suspense fallback={<N8nPanelSkeleton />}>
        <N8nPanel />
      </Suspense>
    </>
  );
}
