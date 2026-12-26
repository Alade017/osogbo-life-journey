import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import {
  initialNpcBudget,
  applyNpcEconomyEvent,
  chooseNpcPurchase,
  npcEssentialReserve,
  npcShiftPayEstimate,
} from "@/game/npc-population-economy";

const npc = NPC_POPULATION.find((n) => n.source === "generated" && n.category === "worker")!;
const budget = initialNpcBudget(npc)!;
const income = {
  id: "shift-1",
  minute: 480,
  kind: "income",
  amount: npcShiftPayEstimate(npc),
  completedWork: true,
} as const;

describe("local NPC economy", () => {
  it("initializes stable NPC-only budgets", () => {
    expect(initialNpcBudget(npc)).toEqual(budget);
    expect(initialNpcBudget(NPC_POPULATION[0]!)).toBeNull();
  });
  it("credits completed work and rejects repeated or stale events", () => {
    const result = applyNpcEconomyEvent(npc, budget, income);
    expect(result.accepted).toBe(true);
    expect(result.budget.cash).toBe(budget.cash + income.amount);
    expect(applyNpcEconomyEvent(npc, result.budget, income).accepted).toBe(false);
    expect(
      applyNpcEconomyEvent(npc, result.budget, { ...income, id: "older", minute: 479 }).accepted,
    ).toBe(false);
    expect(applyNpcEconomyEvent(npc, budget, { ...income, completedWork: false }).accepted).toBe(
      false,
    );
  });
  it("protects reserves and rejects invalid or excessive expenses", () => {
    const expense = {
      id: "food-1",
      minute: 500,
      kind: "expense",
      category: "food",
      amount: 100,
    } as const;
    expect(applyNpcEconomyEvent(npc, budget, expense).budget.cash).toBe(budget.cash - 100);
    expect(applyNpcEconomyEvent(npc, budget, { ...expense, amount: budget.cash + 1 }).budget).toBe(
      budget,
    );
    expect(applyNpcEconomyEvent(npc, budget, { ...expense, amount: -1 }).accepted).toBe(false);
    expect(
      applyNpcEconomyEvent(
        npc,
        { ...budget, cash: npcEssentialReserve() },
        { ...expense, category: "recreation" },
      ).accepted,
    ).toBe(false);
  });
  it("transfers savings without creating money", () => {
    const result = applyNpcEconomyEvent(npc, budget, {
      id: "save-1",
      minute: 600,
      kind: "save",
      amount: 100,
    });
    expect(result.accepted).toBe(true);
    expect(result.budget.cash + result.budget.savings).toBe(budget.cash + budget.savings);
    expect(
      applyNpcEconomyEvent(npc, result.budget, {
        id: "withdraw-1",
        minute: 601,
        kind: "withdraw",
        amount: 100,
      }).budget.cash,
    ).toBe(budget.cash);
  });
  it("selects only available affordable offers", () => {
    const offers = [
      { id: "closed", price: 1, available: false, category: "food" },
      { id: "food", price: 100, available: true, category: "food" },
      { id: "expensive", price: budget.cash + 1, available: true, category: "food" },
    ] as const;
    expect(chooseNpcPurchase(budget, offers, "food")?.id).toBe("food");
    expect(chooseNpcPurchase({ ...budget, cash: 0 }, offers, "food")).toBeNull();
  });
});
