import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { loadInbox } from "@/lib/ai-inbox/data";
import { groupInbox } from "@/lib/ai-inbox/logic";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { InboxSections } from "@/components/ai-inbox/inbox-sections";

export const metadata: Metadata = { title: "Voorstellen" };

export default async function ProposalsPage() {
  await requireAdmin();
  const result = await loadInbox();

  return (
    <>
      <PageHeader eyebrow="Systeem" title="Voorstellen">
        Voorstellen van je Telegram-assistent. Hij kan alleen hier iets klaarzetten, nergens anders. Pas als jij op
        Toevoegen klikt, wordt het een echte taak of idee.
      </PageHeader>
      {result.ok ? <InboxSections groups={groupInbox(result.data)} /> : <LoadError what="Je voorstellen" />}
    </>
  );
}
