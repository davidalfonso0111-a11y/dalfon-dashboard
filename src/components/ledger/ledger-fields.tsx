"use client";

import { useState } from "react";
import { cx } from "@/components/ui";
import { fieldClass } from "@/components/trading/trade-form";
import { SignToggle } from "@/components/trading/sign-toggle";
import {
  CATEGORIES,
  CATEGORY_LABEL,
  SOURCES,
  SOURCE_LABEL,
  PAID_LABEL,
  PAID_WITH,
  incomeCategoryFor,
  normalizeCategory,
  type Category,
  type PaidWith,
  type Source,
} from "@/lib/ledger/logic";

/** Velden van één boekhoudregel. Negatief bedrag = uitgave, positief = inkomst (knop ± voor gsm). */
export function LedgerFields({
  idPrefix,
  date,
  amount = "",
  category = "account",
  source = "trading",
  description = "",
  projectId = null,
  extended = false,
  client = null,
  paidWith = null,
  bankRef = null,
}: {
  idPrefix: string;
  date: string;
  amount?: string;
  category?: Category;
  source?: Source;
  description?: string;
  /** Gekoppeld project (blijft behouden bij bewerken). */
  projectId?: string | null;
  /** Toon klant en betaalwijze (na de nieuwe SQL). */
  extended?: boolean;
  client?: string | null;
  paidWith?: PaidWith | null;
  bankRef?: string | null;
}) {
  const [value, setValue] = useState(amount);
  const [src, setSrc] = useState<Source>(source);
  const [cat, setCat] = useState<Category>(category);
  // Zolang je de categorie niet zelf kiest, volgt ze bron en teken: een inkomst van
  // Projecten wordt "Projectinkomsten", van trading "Payouts (trading)".
  const [catTouched, setCatTouched] = useState(amount !== "");
  const field = cx(fieldClass, "h-10 w-full");
  const amountId = `${idPrefix}-amount`;
  const negative = value.trim().startsWith("-");
  const positive = value.trim() !== "" && !negative && value.trim() !== "-";
  const autoCategory: Category = positive ? (incomeCategoryFor(src) ?? "other") : "account";
  const shownCategory = !catTouched ? autoCategory : value.trim() === "" ? cat : normalizeCategory(cat, src, positive ? 1 : -1);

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
        <select
          id={`${idPrefix}-category`}
          name="category"
          value={shownCategory}
          onChange={(e) => {
            setCat(e.target.value as Category);
            setCatTouched(true);
          }}
          className={field}
        >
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
        <select
          id={`${idPrefix}-source`}
          name="source"
          value={src}
          onChange={(e) => setSrc(e.target.value as Source)}
          className={field}
        >
          {SOURCES.map((s) => (
            <option key={s} value={s}>
              {SOURCE_LABEL[s]}
            </option>
          ))}
        </select>
      </div>
      {extended ? (
        <>
          <input type="hidden" name="bankRef" value={bankRef ?? ""} />
          {positive && src === "projects" ? (
            <div>
              <label htmlFor={`${idPrefix}-client`} className="mb-1 block text-xs text-muted">
                Klant of project
              </label>
              <input id={`${idPrefix}-client`} name="client" maxLength={80} defaultValue={client ?? ""} placeholder="bv. Belles Creator" className={field} />
            </div>
          ) : null}
          <div>
            <label htmlFor={`${idPrefix}-paid`} className="mb-1 block text-xs text-muted">
              Betaald met
            </label>
            <select id={`${idPrefix}-paid`} name="paidWith" defaultValue={paidWith ?? ""} className={field}>
              <option value="">Weet ik niet</option>
              {PAID_WITH.map((v) => (
                <option key={v} value={v}>
                  {PAID_LABEL[v]}
                </option>
              ))}
            </select>
          </div>
        </>
      ) : null}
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
