"use client";

import { useState } from "react";
import { cx } from "@/components/ui";
import { fieldClass } from "@/components/trading/trade-form";
import { SignToggle } from "@/components/trading/sign-toggle";
import { CATEGORIES, CATEGORY_LABEL, SOURCES, SOURCE_LABEL, type Category, type Source } from "@/lib/ledger/logic";

/** Velden van één boekhoudregel. Negatief bedrag = uitgave, positief = inkomst (knop ± voor gsm). */
export function LedgerFields({
  idPrefix,
  date,
  amount = "",
  category = "account",
  source = "trading",
  description = "",
  projectId = null,
}: {
  idPrefix: string;
  date: string;
  amount?: string;
  category?: Category;
  source?: Source;
  description?: string;
  /** Gekoppeld project (blijft behouden bij bewerken). */
  projectId?: string | null;
}) {
  const [value, setValue] = useState(amount);
  const field = cx(fieldClass, "h-10 w-full");
  const amountId = `${idPrefix}-amount`;
  const negative = value.trim().startsWith("-");

  return (
    <div className="grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">
      <input type="hidden" name="projectId" value={projectId ?? ""} />
      <div>
        <label htmlFor={`${idPrefix}-date`} className="mb-1 block text-xs text-muted">
          Datum
        </label>
        <input
          id={`${idPrefix}-date`}
          name="date"
          type="date"
          required
          defaultValue={date}
          className={field}
        />
      </div>
      <div>
        <label htmlFor={amountId} className="mb-1 block text-xs text-muted">
          Bedrag in euro ({value.trim() === "" ? "min = uitgave" : negative ? "uitgave" : "inkomst"})
        </label>
        <div className="flex gap-2">
          <input
            id={amountId}
            name="amount"
            inputMode="decimal"
            autoComplete="off"
            required
            maxLength={14}
            placeholder="bv. -138,15 of 1640,95"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className={cx(fieldClass, "h-10 min-w-0 flex-1")}
          />
          <SignToggle value={value} onChange={setValue} inputId={amountId} />
        </div>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-category`} className="mb-1 block text-xs text-muted">
          Categorie
        </label>
        <select id={`${idPrefix}-category`} name="category" defaultValue={category} className={field}>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABEL[c]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-source`} className="mb-1 block text-xs text-muted">
          Bron
        </label>
        <select id={`${idPrefix}-source`} name="source" defaultValue={source} className={field}>
          {SOURCES.map((s) => (
            <option key={s} value={s}>
              {SOURCE_LABEL[s]}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor={`${idPrefix}-description`} className="mb-1 block text-xs text-muted">
          Omschrijving
        </label>
        <input
          id={`${idPrefix}-description`}
          name="description"
          required
          maxLength={120}
          autoComplete="off"
          placeholder="bv. Topstep 100k"
          defaultValue={description}
          className={field}
        />
      </div>
    </div>
  );
}
