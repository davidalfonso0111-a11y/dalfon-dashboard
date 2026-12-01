import { FEATURES, FEATURE_LABEL, type Feature } from "@/lib/auth-rules";

/** Vinkjes voor de functies die je per gebruiker aan of uit kunt zetten. */
export function FeatureCheckboxes({ defaultChecked, idPrefix }: { defaultChecked: readonly Feature[]; idPrefix: string }) {
  return (
    <fieldset className="space-y-1">
      <legend className="mb-1 text-xs text-muted">Mag gebruiken</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-1">
        {FEATURES.map((f) => (
          <label key={f} htmlFor={`${idPrefix}-${f}`} className="flex h-9 items-center gap-2 text-[15px]">
            <input
              id={`${idPrefix}-${f}`}
              type="checkbox"
              name="features"
              value={f}
              defaultChecked={defaultChecked.includes(f)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
            {FEATURE_LABEL[f]}
          </label>
        ))}
      </div>
      <p className="text-xs text-faint">Vandaag en Instellingen zijn er altijd.</p>
    </fieldset>
  );
}
