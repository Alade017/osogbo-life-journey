import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({}) } }));

import { splitPendingCookMeals } from "@/lib/game";

describe("splitPendingCookMeals", () => {
  const pending = [
    { requestId: "started-cook", action: "cook" as const },
    { requestId: "never-started", action: "cook" as const },
    { requestId: "started-eat", action: "eat" as const },
  ];

  it("eats only the choices whose timer really started", () => {
    const { toEat, toDiscard } = splitPendingCookMeals(
      pending,
      new Set(["started-cook", "started-eat"]),
    );

    expect(toEat).toEqual([
      { requestId: "started-cook", action: "cook" },
      { requestId: "started-eat", action: "eat" },
    ]);
    expect(toDiscard).toEqual(["never-started"]);
  });

  it("discards everything when no timer started", () => {
    const { toEat, toDiscard } = splitPendingCookMeals(pending, new Set());

    expect(toEat).toEqual([]);
    expect(toDiscard).toEqual(["started-cook", "never-started", "started-eat"]);
  });

  it("does nothing when nothing is pending", () => {
    expect(splitPendingCookMeals([], new Set(["x"]))).toEqual({ toEat: [], toDiscard: [] });
  });
});
