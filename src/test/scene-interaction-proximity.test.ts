import { describe, expect, it } from "vitest";
import { nearestSceneInteraction } from "@/game/scene-interaction-proximity";

describe("scene interaction proximity", () => {
  const targets = [
    { id: "door", point: [0, 0] as const },
    { id: "lift", point: [3, 0] as const },
  ];
  it("selects only the closest target within range", () => {
    expect(nearestSceneInteraction(targets, [2, 0])?.id).toBe("lift");
    expect(nearestSceneInteraction(targets, [10, 0])).toBeNull();
  });
  it("keeps equal-distance ordering stable and rejects invalid coordinates", () => {
    expect(nearestSceneInteraction(targets, [1.5, 0])?.id).toBe("door");
    expect(nearestSceneInteraction(targets, [NaN, 0])).toBeNull();
    expect(nearestSceneInteraction([], [0, 0])).toBeNull();
  });
});
