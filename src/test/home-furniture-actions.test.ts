import { describe, expect, it } from "vitest";
import {
  HOME_FURNITURE_ACTIONS,
  homeFurnitureAction,
  homeFurnitureActions,
  homeFurnitureNeed,
} from "@/lib/home-furniture-actions";
import { ACTION_CATALOG } from "@/lib/life-simulation";
import { homeFurnitureLabel } from "@/lib/home-furniture-label";

describe("home furniture actions", () => {
  it("gives the new furniture their actions", () => {
    expect(homeFurnitureAction("dumbbells")).toBe("lift_weights");
    expect(homeFurnitureAction("multi-gym-machine")).toBe("lift_weights");
    expect(homeFurnitureAction("yoga-mat")).toBe("stretch_yoga");
    expect(homeFurnitureAction("ottoman-basic")).toBe("rest_ottoman");
    expect(homeFurnitureAction("bedside-lamp")).toBe("read_lamp");
    expect(homeFurnitureAction("floor-lamp")).toBe("read_lamp");
    expect(homeFurnitureAction("treadmill")).toBe("exercise");
    expect(homeFurnitureAction("sofa-2")).toBe("relax_sofa");
  });

  it("lists the sofa stretch alongside relax for the three-seater", () => {
    expect(homeFurnitureActions("sofa-2")).toEqual(["relax_sofa", "stretch_sofa"]);
  });

  it("gives every mapped action a catalogue entry, and the new items a need", () => {
    for (const [item, action] of Object.entries(HOME_FURNITURE_ACTIONS)) {
      expect(ACTION_CATALOG[action], `${item} -> ${action}`).toBeDefined();
    }
    for (const item of [
      "sofa-2",
      "treadmill",
      "dumbbells",
      "multi-gym-machine",
      "yoga-mat",
      "ottoman-basic",
      "bedside-lamp",
      "floor-lamp",
    ]) {
      expect(homeFurnitureNeed(item), `${item} needs a need label`).not.toBeNull();
    }
  });

  it("names the three-seater sofa", () => {
    expect(homeFurnitureLabel("sofa-2")).toBe("Three-seater sofa");
    expect(homeFurnitureLabel("dining-chair")).toBe("Dining Chair");
  });
});
