import { describe, expect, it } from "vitest";
import {
  SINGLE_ROOM_ARCHITECTURE,
  validateSingleRoomArchitecture,
} from "@/components/game/housing/single-room-architecture";

describe("single-room architectural programme", () => {
  it("defines one enclosed habitable room with no private service rooms", () => {
    const plan = SINGLE_ROOM_ARCHITECTURE;
    expect(plan.spaces).toHaveLength(1);
    expect(plan.spaces[0]?.id).toBe("main-room");
    expect(plan.facilities).toMatchObject({
      privateKitchen: false,
      privateBathroom: false,
      privateToilet: false,
      sharedFacilitiesOutsideUnit: true,
    });
    expect(plan.circulation.internalDoors).toEqual([]);
  });

  it("defines a real entrance and opposing ventilation openings", () => {
    const { entrance, windows } = SINGLE_ROOM_ARCHITECTURE.openings;
    expect(entrance.clearWidth).toBe(0.9);
    expect(entrance.clearHeight).toBe(2.1);
    expect(windows).toHaveLength(2);
    expect(windows.map((window) => window.wall)).toEqual(["left", "right"]);
    expect(windows.every((window) => window.clearWidth === 1.4)).toBe(true);
  });

  it("keeps the room dimensions consistent with the established game footprint", () => {
    const { width, depth } = SINGLE_ROOM_ARCHITECTURE.footprint;
    const bounds = SINGLE_ROOM_ARCHITECTURE.spaces[0]!.bounds;
    expect(bounds.maxX - bounds.minX).toBe(width);
    expect(bounds.maxZ - bounds.minZ).toBe(depth);
  });

  it("passes its architectural consistency checks", () => {
    expect(validateSingleRoomArchitecture()).toEqual([]);
  });
});
