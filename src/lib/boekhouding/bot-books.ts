import "server-only";
import { botReceiptFile, botSelect, type BotTable } from "@/lib/bot/db";
import { loadWiseAccount } from "@/lib/wise/client";
import { loadIngTransactions, type IngLink } from "@/lib/enablebanking/client";
import type { LedgerEntry } from "@/lib/ledger/logic";
import type { CryptoChange } from "@/lib/finance/auto";
import { wiseBankTxs } from "./bank";
import { buildLines, type BankTx, type Debt, type Receipt } from "./logic";
import { quarterFile } from "./quarter-file";

/** Kwartaalbestand voor Eunice. Alleen aanroepen nadat de bot-sleutel gecontroleerd is. Faalt als er iets ontbreekt. */
export async function botQuarterFile(quarter: string, format: "pdf" | "xlsx"): Promise<Response | null | "failed"> {
  const read = async <T,>(table: BotTable, columns: string): Promise<T[] | null> => {
    const r = await botSelect(table, columns, { limit: 2000 });
    return r.ok ? (r.rows as unknown as T[]) : null;
  };
  const [entries, receipts, debts, changes, links, wise] = await Promise.all([
    read<LedgerEntry>("ledger_entries", "id, entry_month, entry_date, amount_cents, category, source, client, paid_with, bank_ref, project_id, project_name, description, created_at"),
    read<Receipt>("receipts", "id, ledger_entry_id, image_path, merchant, receipt_date, total_cents, vat_cents, status, check_reason, paid_with"),
    read<Debt>("debts", "name, total_cents, paid_cents, due_date, urgency"),
    read<CryptoChange>("crypto_changes", "id, holding_name, delta_sats, price_eur, is_start, changed_at"),
    read<IngLink>("bank_links", "accounts, valid_until"),
    loadWiseAccount({ withTransactions: true, asOwner: true }),
  ]);
  if (!entries || !receipts) return "failed";

  // Een bank die niet laadt, zou stil een onvolledig bestand geven: dan liever niets.
  let txs: BankTx[] = [];
  if (wise.state === "error" || (wise.state === "ok" && wise.data.transactions && !wise.data.transactions.ok)) return "failed";
  if (wise.state === "ok" && wise.data.transactions?.ok) txs = wiseBankTxs(wise.data.transactions.data);
  if (links?.[0]) {
    const ing = await loadIngTransactions(links[0]);
    if (ing.state === "error") return "failed";
    if (ing.state === "ok") txs = txs.concat(ing.data.txs);
  }
  const list = receipts.map((r) => ({ ...r, total_cents: Number(r.total_cents), vat_cents: r.vat_cents == null ? null : Number(r.vat_cents) }));
  return quarterFile(
    quarter,
    format,
    {
      lines: buildLines(entries.map((e) => ({ ...e, amount_cents: Number(e.amount_cents) })), txs, list),
      receipts: list,
      debts: (debts ?? []).map((d) => ({ ...d, total_cents: Number(d.total_cents), paid_cents: Number(d.paid_cents) })),
      changes: changes ?? [],
    },
    botReceiptFile,
    true,
  );
}
