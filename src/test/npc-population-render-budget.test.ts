import { describe, expect, it } from "vitest";
import {
  POPULATION_RENDER_BUDGET,
  selectPopulationRenderIds,
} from "@/game/npc-population-render-budget";
const candidates = Array.from({ length: 12 }, (_, index) => ({
  id: String(index).padStart(2, "0"),
  position: { x: index, y: 0 },
}));
describe("population render budgets", () => {
  it("uses device quality caps and prioritizes nearby candidates", () => {
    expect(selectPopulationRenderIds(candidates, { x: 0, y: 0 }, "performance")).toEqual([
      "00",
      "01",
      "02",
      "03",
      "04",
    ]);
    expect(selectPopulationRenderIds(candidates, { x: 11, y: 0 }, "standard")).toHaveLength(8);
    expect(POPULATION_RENDER_BUDGET.performance.poseHz).toBeLessThan(
      POPULATION_RENDER_BUDGET.standard.poseHz,
    );
  });
  it("retains nearby existing actors across small changes", () => {
    const old = new Set(["00", "01", "02", "03", "04"]);
    expect(
      selectPopulationRenderIds(candidates, { x: 2.7, y: 0 }, "performance", old, 1),
    ).toContain("00");
  });
  it("prioritizes active residential task actors without exceeding the quality cap", () => {
    expect(
      selectPopulationRenderIds(
        candidates,
        { x: 0, y: 0 },
        "performance",
        new Set(),
        1,
        ["11", "11", "missing"],
      ),
    ).toEqual(["11", "00", "01", "02", "03"]);
  });
  it("rejects invalid positions and duplicate identities", () => {
    expect(
      selectPopulationRenderIds(
        [candidates[0]!, candidates[0]!, { id: "bad", position: { x: NaN, y: 0 } }],
        null,
        "standard",
      ),
    ).toEqual(["00"]);
  });
});
