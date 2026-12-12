// Pure recipe planning: checks a player's stock against a recipe and works out what a
// cook consumes. The server RPC will run the same rules inside a transaction; this module
// has no database access.

export type RecipeLine = Readonly<{
  ingredient: string;
  quantity: number;
  /** Optional lines never block cooking; they are used only when stock allows. */
  optional?: boolean;
}>;

/** Item IDs held by the player, mapped to units owned. */
export type StockCount = Readonly<Record<string, number>>;

/** Other items that can stand in for an ingredient, in the order they are used. */
export const INGREDIENT_SUBSTITUTES: Readonly<Record<string, readonly string[]>> = {
  fish: ["fresh_catfish"],
};

export type CookPlan =
  | { ok: true; consume: Readonly<Record<string, number>> }
  | {
      ok: false;
      missing: readonly { ingredient: string; needed: number; have: number }[];
    };

const isWholePositive = (value: number) => Number.isSafeInteger(value) && value > 0;

/**
 * Plans one batch of a recipe. Returns the units to consume from each item, or the
 * ingredients that are short. Throws on invalid input, which is a programming error.
 */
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

  // Required lines are checked first so an optional line cannot use up stock a required line needs.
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

  if (missing.length > 0) return { ok: false, missing };
  return { ok: true, consume };
}
