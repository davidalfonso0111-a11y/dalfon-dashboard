"use client";

import { useState, useTransition } from "react";
import { moveProject } from "@/app/(app)/projecten/actions";
import { IconArrowDown, IconArrowUp } from "@/components/icons";

const iconButton =
  "flex h-9 w-9 items-center justify-center rounded-md text-faint hover:bg-raised hover:text-text disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-faint";

/** Pijltjes om een project hoger of lager in de lijst te zetten, altijd zichtbaar in de kop van de kaart. */
export function ProjectMoveButtons({
  id,
  name,
  isFirst,
  isLast,
}: {
  id: string;
  name: string;
  isFirst: boolean;
  isLast: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function move(direction: "up" | "down") {
    setError(null);
    startTransition(async () => {
      const result = await moveProject(id, direction);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="flex shrink-0 items-center">
      <button
        type="button"
        onClick={() => move("up")}
        disabled={pending || isFirst}
        aria-label={`Zet ${name} hoger`}
        title="Hoger"
        className={iconButton}
      >
        <IconArrowUp width={18} height={18} />
      </button>
      <button
        type="button"
        onClick={() => move("down")}
        disabled={pending || isLast}
        aria-label={`Zet ${name} lager`}
        title="Lager"
        className={iconButton}
      >
        <IconArrowDown width={18} height={18} />
      </button>
      {error ? (
        <span role="alert" className="ml-2 text-xs text-bad">
          {error}
        </span>
      ) : null}
    </div>
  );
}
