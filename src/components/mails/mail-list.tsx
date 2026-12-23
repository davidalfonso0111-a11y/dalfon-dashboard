"use client";

import { useState } from "react";
import { cx } from "@/components/ui";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  URGENCY_LABEL,
  countByCategory,
  groupMails,
  type Mail,
  type MailCategory,
} from "@/lib/mails/logic";
import { MailCard } from "./mail-card";

export function MailList({ mails }: { mails: Mail[] }) {
  const [category, setCategory] = useState<MailCategory | null>(null);
  const counts = countByCategory(mails);
  const total = mails.filter((m) => m.status === "new").length;
  const { open, done } = groupMails(mails, category);
  // Een gekozen categorie blijft zichtbaar, ook als de laatste mail erin is afgehandeld.
  const chips = CATEGORIES.filter((c) => counts[c] > 0 || c === category);

  return (
    <div className="space-y-6">
      {mails.length > 0 ? (
        <div role="group" aria-label="Filter op categorie" className="flex flex-wrap gap-2">
          <Chip active={category === null} count={total} onClick={() => setCategory(null)}>
            Alles
          </Chip>
          {chips.map((c) => (
            <Chip key={c} active={category === c} count={counts[c]} onClick={() => setCategory(c)}>
              {CATEGORY_LABEL[c]}
            </Chip>
          ))}
        </div>
      ) : null}

      {open.length === 0 ? (
        <p className="text-sm text-muted">
          {mails.length === 0 ? "Nog geen mails binnen. Nieuwe mails verschijnen hier vanzelf." : "Alles afgehandeld."}
        </p>
      ) : (
        open.map((g) => (
          <section key={g.urgency} aria-labelledby={`mails-${g.urgency}`}>
            <h3
              id={`mails-${g.urgency}`}
              className={cx("mb-3 text-sm font-semibold", g.urgency === "dringend" ? "text-bad-text" : "text-muted")}
            >
              {URGENCY_LABEL[g.urgency]} <span className="font-normal text-faint">{g.mails.length}</span>
            </h3>
            <ul className="space-y-3">
              {g.mails.map((m) => (
                <MailCard key={m.id} mail={m} />
              ))}
            </ul>
          </section>
        ))
      )}

      {done.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-muted hover:text-text">
            Afgehandeld <span className="text-faint">{done.length}</span>
          </summary>
          <ul className="mt-3 space-y-3">
            {done.map((m) => (
              <MailCard key={m.id} mail={m} />
            ))}
          </ul>
        </details>
      ) : null}
    </div>
  );
}

function Chip({
  active,
  count,
  onClick,
  children,
}: {
  active: boolean;
  count: number;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        "press inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm",
        active ? "border-accent bg-accent/14 font-medium text-text" : "border-line-strong text-muted hover:text-text",
      )}
    >
      {children} <span className="text-xs text-faint">{count}</span>
    </button>
  );
}
