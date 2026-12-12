import { describe, expect, it } from "vitest";
import { MEALS } from "@/lib/cooking-menu";
import { RECIPES } from "@/lib/food-ingredients";
import { planCooking, type RecipeLine, type StockCount } from "@/lib/food-recipe-engine";

const everything = (lines: readonly RecipeLine[], units = 10): StockCount =>
  Object.fromEntries(lines.map((line) => [line.ingredient, units]));

describe("planCooking", () => {
  const lines: RecipeLine[] = [
    { ingredient: "rice", quantity: 2 },
    { ingredient: "tomatoes", quantity: 1 },
  ];

  it("consumes exactly the recipe quantities when stock is enough", () => {
    expect(planCooking(lines, { rice: 5, tomatoes: 1 })).toEqual({
      ok: true,
      consume: { rice: 2, tomatoes: 1 },
    });
  });

  it("reports each short ingredient and consumes nothing", () => {
    expect(planCooking(lines, { rice: 1 })).toEqual({
      ok: false,
      missing: [
        { ingredient: "rice", needed: 2, have: 1 },
        { ingredient: "tomatoes", needed: 1, have: 0 },
      ],
    });
  });

  it("scales the quantities by servings", () => {
    expect(planCooking(lines, { rice: 6, tomatoes: 3 }, 3)).toEqual({
      ok: true,
      consume: { rice: 6, tomatoes: 3 },
    });
    expect(planCooking(lines, { rice: 5, tomatoes: 3 }, 3).ok).toBe(false);
  });

  it("uses a substitute when the main ingredient runs short", () => {
    const fish: RecipeLine[] = [{ ingredient: "fish", quantity: 2 }];
    expect(planCooking(fish, { fish: 1, fresh_catfish: 3 })).toEqual({
      ok: true,
      consume: { fish: 1, fresh_catfish: 1 },
    });
  });

  it("never lets a missing optional line block cooking", () => {
    const withOptional: RecipeLine[] = [
      { ingredient: "rice", quantity: 1 },
      { ingredient: "beef", quantity: 1, optional: true },
    ];
    expect(planCooking(withOptional, { rice: 1 })).toEqual({
      ok: true,
      consume: { rice: 1 },
    });
  });

  it("uses an optional line only when stock allows it", () => {
    const withOptional: RecipeLine[] = [
      { ingredient: "rice", quantity: 1 },
      { ingredient: "beef", quantity: 1, optional: true },
    ];
    expect(planCooking(withOptional, { rice: 1, beef: 1 })).toEqual({
      ok: true,
      consume: { rice: 1, beef: 1 },
    });
  });

  it("does not let an optional line take stock a required line needs", () => {
    const shared: RecipeLine[] = [
      { ingredient: "fish", quantity: 1, optional: true },
      { ingredient: "fish", quantity: 1 },
    ];
    expect(planCooking(shared, { fish: 1 })).toEqual({
      ok: true,
      consume: { fish: 1 },
    });
  });

  it("rejects invalid servings, quantities and stock", () => {
    expect(() => planCooking(lines, {}, 0)).toThrow();
    expect(() => planCooking(lines, {}, 1.5)).toThrow();
    expect(() => planCooking([{ ingredient: "rice", quantity: 0 }], {})).toThrow();
    expect(() => planCooking(lines, { rice: -1 })).toThrow();
  });

  it("plans every cooking-menu dish when fully stocked", () => {
    for (const meal of MEALS) {
      const recipe = RECIPES[meal.id];
      expect(planCooking(recipe, everything(recipe)).ok, meal.id).toBe(true);
    }
  });
});
