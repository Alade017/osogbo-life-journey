import { expect, it } from "vitest";
import { bankHistory, isBankTransaction, walletCashInHistory } from "@/lib/wallet-history";

const rows = [
  { id: "reward", kind: "income", category: "mission_reward", amount: 5000 },
  { id: "job", kind: "income", category: "job", amount: 8000, source: "cash" },
  {
    id: "deposit",
    kind: "expense",
    category: "deposit",
    amount: 2000,
    source: "cash",
    destination: "bank",
  },
  {
    id: "withdraw",
    kind: "income",
    category: "withdrawal",
    amount: 1000,
    source: "bank",
    destination: "cash",
  },
  { id: "transfer", kind: "expense", category: "transfer", amount: 900, source: "bank" },
  { id: "food", kind: "expense", category: "food", amount: 1500, source: "cash" },
];

it("treats deposits, withdrawals and transfers as bank money", () => {
  expect(rows.filter(isBankTransaction).map((r) => r.id)).toEqual([
    "deposit",
    "withdraw",
    "transfer",
  ]);
});

it("keeps credits and debits in the bank history", () => {
  expect(bankHistory(rows).map((r) => r.id)).toEqual(["deposit", "withdraw", "transfer"]);
});

it("keeps only cash credits from the game in the wallet history", () => {
  expect(walletCashInHistory(rows).map((r) => r.id)).toEqual(["reward", "job"]);
});
