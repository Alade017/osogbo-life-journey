import { describe, expect, it } from "vitest";
import { MEALS } from "@/lib/cooking-menu";
import { INGREDIENTS, RECIPES } from "@/lib/food-ingredients";

describe("food ingredients", () => {
  it("gives every cooking-menu dish a recipe", () => {
    for (const meal of MEALS) expect(RECIPES[meal.id], meal.id).toBeDefined();
  });

  it("only uses ingredients that exist, with whole positive quantities", () => {
    const ids = new Set(INGREDIENTS.map((item) => item.id));
    for (const [meal, lines] of Object.entries(RECIPES)) {
      expect(lines.length, meal).toBeGreaterThan(0);
      for (const line of lines) {
        expect(ids.has(line.ingredient), `${meal}: ${line.ingredient}`).toBe(true);
        expect(Number.isInteger(line.quantity) && line.quantity > 0, meal).toBe(true);
      }
    }
  });

  it("gives every ingredient a whole naira price", () => {
    for (const item of INGREDIENTS)
      expect(Number.isInteger(item.price) && item.price > 0, item.id).toBe(true);
  });
});
