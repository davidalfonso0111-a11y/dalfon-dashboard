"use client";

import { useState, useTransition } from "react";
import { addProjectIncome, updateProjectDetails } from "@/app/(app)/projecten/actions";
import { cx } from "@/components/ui";
import {
  PROJECT_SCOPES,
  PROJECT_STATUSES,
  PROJECT_STATUS_LABEL,
  SCOPE_LABEL,
  type Project,
} from "@/lib/projects/logic";
import { fieldClass } from "./forms";
import { SignToggle } from "@/components/trading/sign-toggle";

const button =
  "h-10 rounded-lg bg-accent px-4 text-sm font-semibold text-accent-ink hover:bg-accent-hover disabled:opacity-60";

function centsToField(cents: number | null): string {
  return cents === null ? "" : (cents / 100).toFixed(2).replace(".", ",").replace(/,00$/, "");
}

/** Omschrijving, intern/extern, status, klant, budget en deadline. */
export function ProjectDetailsForm({ project }: { project: Project }) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const p = `details-${project.id}`;

  function submit(formData: FormData) {
    formData.set("id", project.id);
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await updateProjectDetails(formData);
      if (result.ok) setSaved(true);
      else setError(result.error);
    });
  }

  return (
    <form action={submit} className="space-y-3">
      <p className="text-sm font-medium">Details</p>
      <div>
        <label htmlFor={`${p}-description`} className="mb-1 block text-xs text-muted">
          Omschrijving
        </label>
        <textarea
          id={`${p}-description`}
          name="description"
          rows={3}
          maxLength={2000}
          defaultValue={project.description ?? ""}
          placeholder="Wat is het doel van dit project?"
          className={cx(fieldClass, "h-auto py-2")}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">
        <div>
          <label htmlFor={`${p}-scope`} className="mb-1 block text-xs text-muted">
            Soort
          </label>
          <select id={`${p}-scope`} name="scope" defaultValue={project.scope} className={fieldClass}>
            {PROJECT_SCOPES.map((s) => (
              <option key={s} value={s}>
                {SCOPE_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${p}-status`} className="mb-1 block text-xs text-muted">
            Status
          </label>
          <select id={`${p}-status`} name="status" defaultValue={project.status} className={fieldClass}>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {PROJECT_STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${p}-client`} className="mb-1 block text-xs text-muted">
            Klant (bij extern)
          </label>
          <input
            id={`${p}-client`}
            name="client"
            maxLength={80}
            autoComplete="off"
            defaultValue={project.client ?? ""}
            placeholder="bv. Bakkerij Janssens"
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor={`${p}-budget`} className="mb-1 block text-xs text-muted">
            Verwachte opbrengst (€)
          </label>
          <input
            id={`${p}-budget`}
            name="budget"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={centsToField(project.budget_cents)}
            placeholder="bv. 2500"
            className={fieldClass}
          />
        </div>
        <div>
          <label htmlFor={`${p}-deadline`} className="mb-1 block text-xs text-muted">
            Deadline
          </label>
          <input
            id={`${p}-deadline`}
            name="deadline"
            type="date"
            defaultValue={project.deadline ?? ""}
            className={fieldClass}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={button}>
          {pending ? "Bezig…" : "Details opslaan"}
        </button>
        {saved ? (
          <span role="status" className="text-sm text-ok">
            Opgeslagen.
          </span>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </form>
  );
}

/** Inkomst of kost boeken op dit project (komt in de Boekhouding, bron Projecten). */
export function ProjectIncomeForm({ projectId, today }: { projectId: string; today: string }) {
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [amount, setAmount] = useState("");
  const [pending, startTransition] = useTransition();
  const p = `income-${projectId}`;

  function submit(formData: FormData) {
    formData.set("projectId", projectId);
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await addProjectIncome(formData);
      if (result.ok) {
        setSaved(true);
        setAmount("");
        setFormKey((k) => k + 1);
      } else setError(result.error);
    });
  }

  return (
    <form key={formKey} action={submit} className="space-y-3">
      <p className="text-sm font-medium">Geld ontvangen (of kost)</p>
      <div className="grid gap-3 sm:grid-cols-[150px_190px_1fr] [&>*]:min-w-0">
        <div>
          <label htmlFor={`${p}-date`} className="mb-1 block text-xs text-muted">
            Datum
          </label>
          <input id={`${p}-date`} name="date" type="date" required defaultValue={today} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={`${p}-amount`} className="mb-1 block text-xs text-muted">
            Bedrag (€)
          </label>
          <div className="flex gap-1.5">
            <SignToggle
              value={amount}
              onChange={setAmount}
              inputId={`${p}-amount`}
              plusLabel="Maak er een inkomst van (min weg)"
              minusLabel="Maak er een uitgave van (min ervoor)"
            />
            <input
              id={`${p}-amount`}
              name="amount"
              inputMode="decimal"
              required
              autoComplete="off"
              placeholder="750 of -50"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className={cx(fieldClass, "min-w-0")}
            />
          </div>
        </div>
        <div>
          <label htmlFor={`${p}-description`} className="mb-1 block text-xs text-muted">
            Omschrijving
          </label>
          <input
            id={`${p}-description`}
            name="description"
            required
            maxLength={120}
            autoComplete="off"
            placeholder="bv. Voorschot factuur 1"
            className={fieldClass}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={button}>
          {pending ? "Bezig…" : "Boeken"}
        </button>
        {saved ? (
          <span role="status" className="text-sm text-ok">
            Geboekt in Boekhouding (Software en tools) en overal meegeteld.
          </span>
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-bad-text">
          {error}
        </p>
      ) : null}
    </form>
  );
}
