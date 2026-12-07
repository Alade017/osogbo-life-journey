import { supabase } from "@/integrations/supabase/client";
import { transactionDirection } from "@/lib/transaction-direction";

export type FinanceGroup = "active" | "passive" | "living" | "lifestyle";

export type FinanceRow = { kind: string; category: string; amount: number; created_at?: string };

/** Lagos keeps UTC+1 all year, so the local day starts at 23:00 UTC the day before. */
const LAGOS_OFFSET_MS = 60 * 60_000;

export function lagosDayStart(now: Date): Date {
  const shifted = new Date(now.getTime() + LAGOS_OFFSET_MS);
  const midnightUtc = Date.UTC(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth(),
    shifted.getUTCDate(),
  );
  return new Date(midnightUtc - LAGOS_OFFSET_MS);
}

const PASSIVE_INCOME = new Set(["business", "businesses", "dividends", "stall_income"]);
const LIVING_EXPENSES = new Set([
  "rent",
  "rented",
  "food",
  "food_delivery",
  "utilities",
  "groceries",
]);
/** Bank moves between cash and bank are not income or spending. */
const TRANSFERS = new Set(["deposit", "withdrawal"]);

/** Sort one transaction into one of the four recap groups, or null for transfers. */
export function financeGroup(row: FinanceRow): FinanceGroup | null {
  if (TRANSFERS.has(row.category)) return null;
  if (transactionDirection(row) === "credit") {
    return PASSIVE_INCOME.has(row.category) ? "passive" : "active";
  }
  return LIVING_EXPENSES.has(row.category) ? "living" : "lifestyle";
}

export type DailyFinanceSummary = {
  totals: Record<FinanceGroup, number>;
  income: number;
  expenses: number;
  net: number;
};

export function summarizeDay(rows: readonly FinanceRow[]): DailyFinanceSummary {
  const totals: Record<FinanceGroup, number> = { active: 0, passive: 0, living: 0, lifestyle: 0 };
  for (const row of rows) {
    const group = financeGroup(row);
    if (group) totals[group] += Math.abs(row.amount);
  }
  const income = totals.active + totals.passive;
  const expenses = totals.living + totals.lifestyle;
  return { totals, income, expenses, net: income - expenses };
}

const DAY_MS = 24 * 60 * 60_000;

/** The Lagos day before the one containing `now`, as a half-open window [from, to). */
export function previousLagosDay(now: Date): { from: Date; to: Date } {
  const to = lagosDayStart(now);
  return { from: new Date(to.getTime() - DAY_MS), to };
}

/** Transactions from one Lagos day, newest first. */
export async function fetchFinanceForWindow(window: {
  from: Date;
  to: Date;
}): Promise<FinanceRow[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("kind, category, amount, created_at")
    .gte("created_at", window.from.toISOString())
    .lt("created_at", window.to.toISOString())
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  return (data ?? []) as FinanceRow[];
}
