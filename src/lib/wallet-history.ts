/**
 * Splits the transaction feed into bank money and money at hand.
 * Bank money is anything that touches the bank account: deposits, withdrawals,
 * transfers, bank fees and complaints.
 */
const BANK_CATEGORIES = new Set([
  "deposit",
  "withdrawal",
  "transfer",
  "bank_fee",
  "bank_complaint",
]);

export type HistoryTransaction = {
  kind: string;
  category: string;
  amount: number;
  source?: string | null;
  destination?: string | null;
};

export function isBankTransaction(tx: HistoryTransaction): boolean {
  return BANK_CATEGORIES.has(tx.category) || tx.source === "bank" || tx.destination === "bank";
}

/** Bank app history: every bank transaction, credits and debits. */
export function bankHistory<T extends HistoryTransaction>(transactions: readonly T[]): T[] {
  return transactions.filter(isBankTransaction);
}

/** Wallet history: money entering the game as cash, excluding bank money. */
export function walletCashInHistory<T extends HistoryTransaction>(transactions: readonly T[]): T[] {
  return transactions.filter((tx) => !isBankTransaction(tx) && tx.kind === "income");
}
