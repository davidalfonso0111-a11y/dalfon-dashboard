import type { InboxGroups } from "@/lib/ai-inbox/logic";
import { InboxCard } from "./inbox-card";

export function InboxSections({ groups }: { groups: InboxGroups }) {
  return (
    <div className="space-y-8">
      <section aria-labelledby="inbox-new">
        <h2 id="inbox-new" className="mb-3 text-sm font-medium text-muted">
          Nieuw <span className="text-faint">{groups.fresh.length}</span>
        </h2>
        {groups.fresh.length === 0 ? (
          <p className="text-sm text-muted">Niets te beoordelen. Vraag je assistent in Telegram iets klaar te zetten.</p>
        ) : (
          <ul className="space-y-3">
            {groups.fresh.map((i) => (
              <InboxCard key={i.id} item={i} />
            ))}
          </ul>
        )}
      </section>

      {groups.handled.length > 0 ? (
        <details className="group">
          <summary className="cursor-pointer text-sm font-medium text-muted hover:text-text">
            Verwerkt en genegeerd <span className="text-faint">{groups.handled.length}</span>
          </summary>
          <ul className="mt-3 space-y-3">
            {groups.handled.map((i) => (
              <InboxCard key={i.id} item={i} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}
