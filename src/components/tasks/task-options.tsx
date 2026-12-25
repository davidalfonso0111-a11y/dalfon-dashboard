import { PRIORITY_LABEL, REPEAT_LABEL, type Priority, type Repeat } from "@/lib/tasks/logic";

const control = "h-10 rounded-lg border border-line bg-ink px-2 text-sm text-muted focus:border-accent focus:outline-none";

/** Keuzelijsten voor prioriteit en herhaling, in het nieuwe-taakveld en bij aanpassen. */
export function TaskOptions({
  id,
  priority,
  repeat,
  withRepeat = true,
}: {
  id: string;
  priority?: Priority | null;
  repeat?: Repeat | null;
  withRepeat?: boolean;
}) {
  return (
    <>
      <select id={`${id}-priority`} name="priority" aria-label="Prioriteit" defaultValue={priority ?? ""} className={control}>
        <option value="">Normaal</option>
        {Object.entries(PRIORITY_LABEL).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {withRepeat ? (
        <select id={`${id}-repeat`} name="repeat" aria-label="Herhalen" defaultValue={repeat ?? ""} className={control}>
          <option value="">Niet herhalen</option>
          {Object.entries(REPEAT_LABEL).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      ) : null}
    </>
  );
}
