"use client";

import { useState } from "react";
import { cx } from "@/components/ui";
import { fieldClass } from "@/components/trading/trade-form";
import { HOLDING_KINDS, HOLDING_KIND_LABEL, type HoldingKind } from "@/lib/finance/logic";

/** Velden van één bezit: soort, naam en saldo (euro) of hoeveelheid (BTC). */
export function HoldingFields({
  idPrefix,
  kind = "bank",
  name = "",
  amount = "",
}: {
  idPrefix: string;
  kind?: HoldingKind;
  name?: string;
  amount?: string;
}) {
  const [chosen, setChosen] = useState<HoldingKind>(kind);
  const field = cx(fieldClass, "h-10 w-full");
  const isBtc = chosen === "btc";

  return (
    <div className="grid gap-3 sm:grid-cols-3 [&>*]:min-w-0">
      <div>
        <label htmlFor={`${idPrefix}-kind`} className="mb-1 block text-xs text-muted">
          Soort
        </label>
        <select
          id={`${idPrefix}-kind`}
          name="kind"
          value={chosen}
          onChange={(e) => setChosen(e.target.value as HoldingKind)}
          className={field}
        >
          {HOLDING_KINDS.map((k) => (
            <option key={k} value={k}>
              {HOLDING_KIND_LABEL[k]}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor={`${idPrefix}-name`} className="mb-1 block text-xs text-muted">
          Naam
        </label>
        <input
          id={`${idPrefix}-name`}
          name="name"
          required
          maxLength={60}
          autoComplete="off"
          placeholder={isBtc ? "bv. Ledger-wallet" : "bv. Wise"}
          defaultValue={name}
          className={field}
        />
      </div>
      <div>
        <label htmlFor={`${idPrefix}-amount`} className="mb-1 block text-xs text-muted">
          {isBtc ? "Hoeveelheid in BTC" : "Saldo in euro"}
        </label>
        <input
          id={`${idPrefix}-amount`}
          name="amount"
          inputMode="decimal"
          autoComplete="off"
          required
          maxLength={20}
          placeholder={isBtc ? "bv. 0,0523" : "bv. 1250,50"}
          defaultValue={amount}
          className={field}
        />
      </div>
    </div>
  );
}
