import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { cleanQuery, searchAll } from "@/lib/search";

export const metadata: Metadata = { title: "Zoeken" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireUser();
  const raw = (await searchParams).q;
  const q = cleanQuery(typeof raw === "string" ? raw : "");
  const result = q.length >= 2 ? await searchAll(q) : null;

  return (
    <>
      <PageHeader eyebrow="Zoeken" title="Zoek in alles">
        Taken, agenda, ideeën, projecten, mails, betalingen en boekhouding.
      </PageHeader>
      <form action="/zoeken" className="mb-6 flex gap-2">
        <input
          type="search"
          name="q"
          defaultValue={q}
          aria-label="Zoekwoord"
          placeholder="Typ minstens 2 letters"
          className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-raised px-3 text-[15px]"
        />
        <button type="submit" className="h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink">
          Zoek
        </button>
      </form>
      {result?.failed ? <p className="mb-4 text-sm text-bad-text">Niet alles kon doorzocht worden.</p> : null}
      {result && result.groups.length === 0 ? <p className="text-muted">Niets gevonden voor “{q}”.</p> : null}
      <div className="space-y-6">
        {result?.groups.map((g) => (
          <section key={g.label}>
            <h2 className="mb-2 text-lg font-semibold">{g.label}</h2>
            <ul className="space-y-2">
              {g.hits.map((h) => (
                <li key={h.id}>
                  <Link href={h.href} className="card block rounded-xl border border-line bg-panel px-4 py-3 hover:border-line-strong">
                    <p className="truncate text-[15px] font-medium">{h.title}</p>
                    {h.sub ? <p className="truncate text-sm text-muted">{h.sub}</p> : null}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
