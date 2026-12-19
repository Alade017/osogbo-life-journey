// Pure recipe planning: checks stock against a recipe and works out what a cook consumes.
// This module has no database access and is shared by player and NPC cooking adapters.

export type RecipeLine = Readonly<{
  ingredient: string;
  quantity: number;
  optional?: boolean;
}>;
export type StockCount = Readonly<Record<string, number>>;
export const INGREDIENT_SUBSTITUTES: Readonly<Record<string, readonly string[]>> = {
  fish: ["fresh_catfish"],
};
export type CookPlan =
  | { ok: true; consume: Readonly<Record<string, number>> }
  | { ok: false; missing: readonly { ingredient: string; needed: number; have: number }[] };

const isWholePositive = (value: number) => Number.isSafeInteger(value) && value > 0;

/** Plans one batch. Required lines are checked before optional lines. */
export function planCooking(
  lines: readonly RecipeLine[],
  stock: StockCount,
  servings = 1,
): CookPlan {
  if (!isWholePositive(servings)) throw new Error("servings must be a positive whole number");
  for (const [item, units] of Object.entries(stock)) {
    if (!Number.isSafeInteger(units) || units < 0) throw new Error(`invalid stock for ${item}`);
  }
  for (const line of lines) {
    if (!isWholePositive(line.quantity)) throw new Error(`invalid quantity for ${line.ingredient}`);
  }

  const remaining: Record<string, number> = { ...stock };
  const consume: Record<string, number> = {};
  const missing: { ingredient: string; needed: number; have: number }[] = [];
  const ordered = [...lines].sort(
    (a, b) => Number(a.optional ?? false) - Number(b.optional ?? false),
  );

  for (const line of ordered) {
    const needed = line.quantity * servings;
    const sources = [line.ingredient, ...(INGREDIENT_SUBSTITUTES[line.ingredient] ?? [])];
    const have = sources.reduce((sum, item) => sum + (remaining[item] ?? 0), 0);
    if (have < needed) {
      if (!line.optional) missing.push({ ingredient: line.ingredient, needed, have });
      continue;
    }
    let left = needed;
    for (const item of sources) {
      if (left === 0) break;
      const take = Math.min(remaining[item] ?? 0, left);
      if (take > 0) {
        remaining[item] = (remaining[item] ?? 0) - take;
        consume[item] = (consume[item] ?? 0) + take;
        left -= take;
      }
    }
  }
  return missing.length > 0 ? { ok: false, missing } : { ok: true, consume };
}
