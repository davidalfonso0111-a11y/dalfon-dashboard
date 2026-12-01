import { cx } from "@/components/ui";
import { fieldClass } from "@/components/trading/trade-form";
import type { Credential } from "@/lib/credentials/logic";

/** Velden voor een sleutel. Er is bewust GEEN veld voor de waarde zelf. */
export function CredentialFields({ idPrefix, value }: { idPrefix: string; value?: Credential }) {
  const field = cx(fieldClass, "h-10 w-full");
  return (
    <div className="grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">
      <div>
        <label htmlFor={`${idPrefix}-name`} className="mb-1 block text-xs text-muted">
          Naam
        </label>
        <input
          id={`${idPrefix}-name`}
          name="name"
          required
          maxLength={80}
          autoComplete="off"
          placeholder="bv. GitHub-token"
          defaultValue={value?.name ?? ""}
          className={field}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-expires`} className="mb-1 block text-xs text-muted">
          Vervaldatum (leeg = vervalt niet)
        </label>
        <input
          id={`${idPrefix}-expires`}
          name="expires_on"
          type="date"
          defaultValue={value?.expires_on ?? ""}
          className={field}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-purpose`} className="mb-1 block text-xs text-muted">
          Waarvoor
        </label>
        <input
          id={`${idPrefix}-purpose`}
          name="purpose"
          maxLength={200}
          autoComplete="off"
          placeholder="bv. commits lezen in Projecten"
          defaultValue={value?.purpose ?? ""}
          className={field}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-location`} className="mb-1 block text-xs text-muted">
          Waar staat hij
        </label>
        <input
          id={`${idPrefix}-location`}
          name="location"
          maxLength={120}
          autoComplete="off"
          placeholder="bv. Vercel → omgevingsvariabelen"
          defaultValue={value?.location ?? ""}
          className={field}
        />
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-note`} className="mb-1 block text-xs text-muted">
          Notitie (bv. hoe vernieuwen)
        </label>
        <textarea
          id={`${idPrefix}-note`}
          name="note"
          rows={2}
          maxLength={500}
          defaultValue={value?.note ?? ""}
          className={cx(fieldClass, "w-full py-2")}
        />
      </div>
      <p className="text-xs text-faint sm:col-span-2">Plak hier nooit de sleutel zelf; de app weigert tekst die op een sleutel lijkt.</p>
    </div>
  );
}
