import { FEATURES, FEATURE_LABEL, type Feature } from "@/lib/auth-rules";

/** Vinkjes voor de functies die je per gebruiker aan of uit kunt zetten. */
export function FeatureCheckboxes({ defaultChecked, idPrefix }: { defaultChecked: readonly Feature[]; idPrefix: string }) {
  return (
    <fieldset className="space-y-1">
      <legend className="mb-1 text-xs text-muted">Mag gebruiken</legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {FEATURES.map((f) => (
          <label key={f} htmlFor={`${idPrefix}-${f}`} className="switch-row text-[14.5px] font-medium">
            {FEATURE_LABEL[f]}
            <input
              id={`${idPrefix}-${f}`}
              type="checkbox"
              name="features"
              value={f}
              defaultChecked={defaultChecked.includes(f)}
            />
          </label>
        ))}
      </div>
      <p className="text-xs text-faint">Vandaag en Instellingen zijn er altijd.</p>
    </fieldset>
  );
}
