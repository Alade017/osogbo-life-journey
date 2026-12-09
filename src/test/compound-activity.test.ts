import { describe, expect, it } from "vitest";
import { activeCompoundActivity, compoundActivityPoses, isCompoundActivity, type CompoundActivity } from "@/game/compound-nearby-actions";

describe("compound activity presentation", () => {
  const activity: CompoundActivity = { id: "water", locationId: "district-a", anchor: { x: 100, y: 200 } };
  it("keeps a stationary local activity active", () => {
    expect(activeCompoundActivity(activity, "district-a", { x: 102, y: 200 }, false, 12)).toBe(activity);
  });
  it("cancels when blocked, moved, disconnected or relocated", () => {
    expect(activeCompoundActivity(activity, "district-a", activity.anchor, true, 12)).toBeNull();
    expect(activeCompoundActivity(activity, "district-a", { x: 113, y: 200 }, false, 12)).toBeNull();
    expect(activeCompoundActivity(activity, "district-b", activity.anchor, false, 12)).toBeNull();
    expect(activeCompoundActivity(activity, "district-a", null, false, 12)).toBeNull();
  });
  it("only exposes implemented activity poses", () => {
    expect(compoundActivityPoses).toEqual({ water: "collect", wash: "wash", drying: "stretch" });
    expect(isCompoundActivity("courtyard")).toBe(false);
    expect(isCompoundActivity("garage")).toBe(false);
    expect(isCompoundActivity("water")).toBe(true);
  });
});
