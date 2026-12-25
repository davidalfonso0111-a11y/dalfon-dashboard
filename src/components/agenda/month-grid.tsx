import Link from "next/link";
import { cx } from "@/components/ui";
import { monthGrid, timeInBrussels, type DayItem } from "@/lib/agenda/logic";

const WEEKDAYS = ["ma", "di", "wo", "do", "vr", "za", "zo"] as const;

/** Maandoverzicht. Elke dag is een link; tot drie items per dag, de rest als "+n". */
export function MonthGrid({
  month,
  today,
  selected,
  byDay,
}: {
  month: string;
  today: string;
  selected: string | null;
  byDay: Map<string, DayItem[]>;
}) {
  const weeks = monthGrid(month);

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-panel">
      <div className="grid grid-cols-7 border-b border-line text-center text-[11px] font-semibold uppercase tracking-wide text-muted">
        {WEEKDAYS.map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div key={week[0]} className="grid grid-cols-7 border-b border-line last:border-b-0">
          {week.map((day) => {
            const items = byDay.get(day) ?? [];
            const inMonth = day.startsWith(month);
            const isToday = day === today;
            const isSelected = day === selected;
            return (
              <Link
                key={day}
                href={`/agenda?m=${month}&d=${day}`}
                scroll={false}
                aria-current={isToday ? "date" : undefined}
                aria-label={`${Number(day.slice(8))} ${items.length ? `, ${items.length} item${items.length > 1 ? "s" : ""}` : ""}`}
                className={cx(
                  "min-h-[4.25rem] border-l border-line p-1 first:border-l-0 hover:bg-raised sm:min-h-24 sm:p-2",
                  !inMonth && "opacity-45",
                  isSelected && "bg-raised ring-1 ring-inset ring-accent",
                )}
              >
                <span
                  className={cx(
                    "inline-flex size-6 items-center justify-center rounded-full text-[13px]",
                    isToday && "bg-accent font-semibold text-accent-ink",
                  )}
                >
                  {Number(day.slice(8))}
                </span>
                {/* Gsm: alleen puntjes. Groter scherm: korte titels. */}
                <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden">
                  {items.slice(0, 4).map((item) => (
                    <span
                      key={item.type === "event" ? item.event.id : item.deadline.id}
                      className={cx("size-1.5 rounded-full", item.type === "deadline" ? "bg-warn" : "bg-accent")}
                    />
                  ))}
                </div>
                <ul className="mt-1 hidden space-y-0.5 sm:block">
                  {items.slice(0, 3).map((item) => (
                    <li
                      key={item.type === "event" ? item.event.id : item.deadline.id}
                      className={cx(
                        "truncate rounded px-1 text-[11px] leading-5",
                        item.type === "deadline" ? "bg-warn/15 text-warn" : "bg-accent/15 text-text",
                      )}
                    >
                      {item.type === "event"
                        ? `${item.event.all_day ? "" : `${timeInBrussels(item.event.starts_at)} `}${item.event.title}`
                        : item.deadline.title}
                    </li>
                  ))}
                  {items.length > 3 ? <li className="px-1 text-[11px] text-muted">+{items.length - 3}</li> : null}
                </ul>
              </Link>
            );
          })}
        </div>
      ))}
    </div>
  );
}
