import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { loadMails } from "@/lib/mails/data";
import { MAILBOX } from "@/lib/mails/logic";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { MailList } from "@/components/mails/mail-list";

export const metadata: Metadata = { title: "AI-postvak" };

export default async function MailboxPage() {
  await requireAdmin();
  const result = await loadMails();

  return (
    <>
      <PageHeader eyebrow="Systeem" title="AI-postvak">
        Nieuwe mails van {MAILBOX}, door AI gesorteerd op categorie en dringendheid. Wat je hier afvinkt of weghaalt, verandert
        niets in Gmail.
      </PageHeader>
      {result.ok ? <MailList mails={result.data} /> : <LoadError what="Je mails" />}
    </>
  );
}
