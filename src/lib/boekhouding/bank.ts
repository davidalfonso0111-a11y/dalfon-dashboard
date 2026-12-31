import type { WiseTransactionEur } from "@/lib/wise/rules";
import type { BankTx } from "./logic";

/** Wise-activiteiten → bankregels. Zonder koers naar euro kunnen we niet vergelijken. */
export function wiseBankTxs(list: WiseTransactionEur[]): BankTx[] {
  return list
    .filter((t) => t.eurCents !== null)
    .map((t) => ({ ref: `wise:${t.id}`.slice(0, 200), bank: "wise" as const, date: t.date, title: t.title, cents: t.eurCents as number }));
}
