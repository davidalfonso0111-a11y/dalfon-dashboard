import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { loadAanvragen } from "@/lib/aanvragen/data";
import { groupLeads, LANDING_PATH } from "@/lib/aanvragen/logic";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { AanvraagCard } from "@/components/aanvragen/aanvraag-card";
import { IconExternal } from "@/components/icons";

export const metadata: Metadata = { title: "Aanvragen" };

export default async function AanvragenPage() {
  await requireAdmin();
  const result = await loadAanvragen();

  return (
    <>
      <PageHeader
        eyebrow="Verdienen"
        title="Aanvragen"
        actions={
          <Link
            href={LANDING_PATH}
            target="_blank"
            className="press inline-flex h-10 items-center gap-2 rounded-lg border border-line-strong px-4 text-sm font-medium hover:border-accent hover:bg-raised"
          >
            Homepage bekijken <IconExternal width={15} height={15} />
          </Link>
        }
      >
        Wat bezoekers via je DALFON-homepage aanvragen, via het formulier of via DALFON AI. Mail ze rechtstreeks en houd de status bij.
      </PageHeader>
      {result.ok ? <AanvraagLists items={result.data} /> : <LoadError what="Je aanvragen" />}
    </>
  );
}

function AanvraagLists({ items }: { items: Parameters<typeof groupLeads>[0] }) {
  const { open, closed } = groupLeads(items);
  return (
    <div className="space-y-8">
      <section aria-labelledby="aanvragen-open">
        <h2 id="aanvragen-open" className="mb-3 text-sm font-medium text-muted">
          Open <span className="text-faint">{open.length}</span>
        </h2>
        {open.length === 0 ? (
          <p className="text-sm text-muted">Nog geen open aanvragen. Deel je homepage om de eerste binnen te halen.</p>
        ) : (
          <ul className="space-y-3">
            {open.map((i) => (
              <AanvraagCard key={i.id} item={i} />
            ))}
          </ul>
        )}
      </section>
      {closed.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-muted hover:text-text">
            Aangenomen en afgewezen <span className="text-faint">{closed.length}</span>
          </summary>
          <ul className="mt-3 space-y-3">
            {closed.map((i) => (
              <AanvraagCard key={i.id} item={i} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
