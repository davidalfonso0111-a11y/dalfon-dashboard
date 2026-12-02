import { IdeaCard } from "./idea-card";
import { STATUS_LABEL, type IdeaGroups } from "@/lib/ideas/logic";

function Heading({ id, label, count }: { id: string; label: string; count: number }) {
  return (
    <h2 id={id} className="mb-3 text-lg font-semibold">
      {label}
      <span className="ml-2 text-base font-normal text-faint">{count}</span>
    </h2>
  );
}

export function IdeaSections({
  groups,
  projectByIdea,
  canProjects = false,
}: {
  groups: IdeaGroups;
  /** Idee-id → naam van het project dat eruit ontstond. */
  projectByIdea?: Record<string, string>;
  canProjects?: boolean;
}) {
  const total = groups.new.length + groups.developed.length + groups.dropped.length;
  if (total === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">
        Nog geen ideeën. Schrijf hierboven het eerste op.
      </p>
    );
  }

  return (
    <div className="space-y-10">
      <section aria-labelledby="ideeen-nieuw">
        <Heading id="ideeen-nieuw" label={STATUS_LABEL.new} count={groups.new.length} />
        {groups.new.length > 0 ? (
          <ul className="space-y-3">
            {groups.new.map((i) => (
              <IdeaCard key={i.id} idea={i} projectName={projectByIdea?.[i.id] ?? null} canProjects={canProjects} />
            ))}
          </ul>
        ) : (
          <p className="text-muted">Geen nieuwe ideeën.</p>
        )}
      </section>

      {groups.developed.length > 0 ? (
        <section aria-labelledby="ideeen-uitgewerkt">
          <Heading id="ideeen-uitgewerkt" label={STATUS_LABEL.developed} count={groups.developed.length} />
          <ul className="space-y-3">
            {groups.developed.map((i) => (
              <IdeaCard key={i.id} idea={i} projectName={projectByIdea?.[i.id] ?? null} canProjects={canProjects} />
            ))}
          </ul>
        </section>
      ) : null}

      {groups.dropped.length > 0 ? (
        <section aria-labelledby="ideeen-geschrapt">
          <details>
            <summary className="mb-3 cursor-pointer text-lg font-semibold text-muted hover:text-text">
              {STATUS_LABEL.dropped}
              <span className="ml-2 text-base font-normal text-faint">{groups.dropped.length}</span>
            </summary>
            <ul id="ideeen-geschrapt" className="space-y-3">
              {groups.dropped.map((i) => (
                <IdeaCard key={i.id} idea={i} projectName={projectByIdea?.[i.id] ?? null} canProjects={canProjects} />
              ))}
            </ul>
          </details>
        </section>
      ) : null}
    </div>
  );
}
