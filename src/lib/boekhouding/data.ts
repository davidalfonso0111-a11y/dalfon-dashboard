import "server-only";
import { requireFeature } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadWiseAccount } from "@/lib/wise/client";
import { loadIngAccount, type IngResult } from "@/lib/enablebanking/client";
import { loadLedger } from "@/lib/ledger/data";
import type { LoadResult } from "@/lib/result";
import type { LedgerEntry } from "@/lib/ledger/logic";
import { wiseBankTxs } from "./bank";
import { buildLines, type BankTx, type Debt, type Line, type Receipt } from "./logic";

export type Books = {
  entries: LedgerEntry[];
  lines: Line[];
  receipts: Receipt[];
  debts: Debt[];
  /** false = de nieuwe SQL is nog niet uitgevoerd. */
  extended: boolean;
  wise: "ok" | "off" | "error";
  ing: IngResult;
  notes: string[];
};

/** Alles wat de pagina en het kwartaalbestand nodig hebben. */
export async function loadBooks(): Promise<LoadResult<Books>> {
  const user = await requireFeature("accounting");
  const supabase = await createClient();
  const [ledger, wise, ing, receipts, debts] = await Promise.all([
    loadLedger(),
    loadWiseAccount({ withTransactions: true }),
    loadIngAccount(),
    supabase
      .from("receipts")
      .select("id, ledger_entry_id, image_path, merchant, receipt_date, total_cents, vat_cents, status, check_reason, paid_with")
      .eq("user_id", user.id)
      .order("receipt_date", { ascending: false })
      .limit(2000),
    supabase.from("debts").select("name, total_cents, paid_cents, due_date, urgency").eq("user_id", user.id).limit(200),
  ]);
  if (!ledger.ok) return { ok: false };

  const notes: string[] = [];
  let txs: BankTx[] = [];
  if (wise.state === "error") notes.push(`Wise laden lukte niet: ${wise.detail}`);
  else if (wise.state === "ok" && wise.data.transactions) {
    if (wise.data.transactions.ok) txs = wiseBankTxs(wise.data.transactions.data);
    else notes.push(`Wise laden lukte niet: ${wise.data.transactions.detail}`);
  }
  if (ing.state === "ok") {
    txs = txs.concat(ing.data.txs);
    notes.push(...ing.data.notes);
  } else if (ing.state === "error") notes.push(`ING laden lukte niet: ${ing.detail}`);

  const list: Receipt[] = (receipts.data ?? []).map((r) => ({
    ...(r as Receipt),
    total_cents: Number(r.total_cents),
    vat_cents: r.vat_cents == null ? null : Number(r.vat_cents),
  }));
  return {
    ok: true,
    data: {
      entries: ledger.data,
      lines: buildLines(ledger.data, txs, list),
      receipts: list,
      debts: (debts.data ?? []).map((d) => ({ ...(d as Debt), total_cents: Number(d.total_cents), paid_cents: Number(d.paid_cents) })),
      extended: !receipts.error,
      wise: wise.state,
      ing,
      notes,
    },
  };
}
