import type { Metadata } from "next";
import Link from "next/link";
import { requireFeature } from "@/lib/auth";
import { loadProjects } from "@/lib/projects/data";
import { portfolioPeriod, portfolioProjects, portfolioSites, portfolioTemplate, projectStats } from "@/lib/projects/logic";
import { formatEuro } from "@/lib/finance/logic";
import { PageHeader } from "@/components/ui";
import { LoadError } from "@/components/load-error";
import { LinkTabs } from "@/components/charts/widgets";
import { IconExternal } from "@/components/icons";
import { PortfolioText } from "@/components/projects/portfolio-text";
import { sitePreviewUrl } from "@/lib/projects/preview";

export const metadata: Metadata = { title: "Portfolio" };

export default async function PortfolioPage() {
  const user = await requireFeature("projects");
  const result = await loadProjects();

  const header = (
    <PageHeader eyebrow="Werk" title="Portfolio">
      Al je afgeronde externe projecten mooi bij elkaar: site, klant, periode, techniek en een uitleg die je zelf kunt
      aanpassen.
    </PageHeader>
  );

  if (!result.ok) {
    return (
      <>
        {header}
        <LoadError what="Je projecten" />
      </>
    );
  }

  const all = result.data;
  const stats = projectStats(all);
  const items = portfolioProjects(all);

  return (
    <>
      {header}
      <LinkTabs
        active="portfolio"
        tabs={[
          { id: "all", label: "Lopend", href: "/projecten", count: stats.internal + stats.external },
          { id: "internal", label: "Intern", href: "/projecten?weergave=internal", count: stats.internal },
          { id: "external", label: "Extern", href: "/projecten?weergave=external", count: stats.external },
          { id: "done", label: "Afgerond", href: "/projecten?weergave=done", count: stats.done },
          { id: "portfolio", label: "Portfolio", href: "/projecten/portfolio", count: items.length },
        ]}
      />

      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">
          Nog niets in je portfolio. Zet een <strong>extern</strong> project op <strong>Afgerond</strong> (bij Beheren op de
          projectkaart), dan verschijnt het hier vanzelf.{" "}
          <Link href="/projecten" className="underline">
            Naar Projecten
          </Link>
        </p>
      ) : (
        <ul className="grid gap-6 lg:grid-cols-2">
          {items.map((p) => {
            const sites = portfolioSites(p);
            const main = sites[0] ?? null;
            const preview = main ? sitePreviewUrl(main.url) : null;
            const suggestion = portfolioTemplate(p);
            const repos = user.isAdmin ? [p.github_repo, ...p.extra_github_repos].filter((r): r is string => Boolean(r)) : [];
            const period = portfolioPeriod(p);
            return (
              <li key={p.id} className="flex min-w-0 flex-col overflow-hidden card rounded-2xl border border-line bg-panel">
                {preview && main ? (
                  <a href={main.url} target="_blank" rel="noopener noreferrer" className="block border-b border-line bg-raised">
                    {/* eslint-disable-next-line @next/next/no-img-element -- externe schermafbeelding, geen Next-optimalisatie */}
                    <img
                      src={preview}
                      alt={`Voorbeeld van ${main.host}`}
                      width={1200}
                      height={750}
                      loading="lazy"
                      className="aspect-[16/10] w-full object-cover object-top"
                    />
                    <span className="sr-only">(opent {main.host} in een nieuw tabblad)</span>
                  </a>
                ) : null}
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div>
                    <h2 className="break-words font-display text-xl font-bold">{p.name}</h2>
                    <p className="mt-0.5 text-sm text-muted">
                      {[p.client ? `Klant: ${p.client}` : null, period].filter(Boolean).join(" · ") || "Extern project"}
                    </p>
                  </div>

                  <PortfolioText id={p.id} text={p.portfolio_text ?? suggestion} suggestion={suggestion} custom={p.portfolio_text !== null} />

                  {sites.length > 0 ? (
                    <ul className="flex flex-wrap gap-1.5" aria-label="Websites">
                      {sites.map((s) => (
                        <li key={s.host} className="max-w-full">
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-full items-center gap-1 rounded-md border border-line bg-raised/60 px-2 py-1 text-[13px] text-accent-soft hover:border-accent hover:underline"
                          >
                            <span className="truncate">{s.host}</span>
                            <IconExternal width={12} height={12} className="shrink-0" />
                            <span className="sr-only">(opent in een nieuw tabblad)</span>
                          </a>
                        </li>
                      ))}
                    </ul>
                  ) : null}

                  <dl className="mt-auto grid grid-cols-2 gap-x-4 gap-y-1 border-t border-line pt-3 text-sm">
                    {repos.length > 0 ? (
                      <>
                        <dt className="text-faint">Code</dt>
                        <dd className="min-w-0 break-words">{repos.join(", ")}</dd>
                      </>
                    ) : null}
                    <dt className="text-faint">Verdiend</dt>
                    <dd className="tabular-nums">{p.earned_cents !== 0 ? formatEuro(p.earned_cents) : "—"}</dd>
                    {p.budget_cents ? (
                      <>
                        <dt className="text-faint">Budget</dt>
                        <dd className="tabular-nums">{formatEuro(p.budget_cents)}</dd>
                      </>
                    ) : null}
                  </dl>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {items.length > 0 ? (
        <p className="mt-4 text-xs text-faint">
          Verdiend en budget zie alleen jij. De voorbeeldbeelden van je sites komen van een gratis schermafbeeldingsdienst
          (WordPress mShots) en kunnen de eerste keer even laden.
        </p>
      ) : null}
    </>
  );
}
