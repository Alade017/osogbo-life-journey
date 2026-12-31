import { describe, expect, it } from "vitest";
import { HOUSE_ROOM_SIZE, houseDoorThreshold } from "@/components/game/housing/house-room-contract";
import {\n  npcResidentialInteriorTransform,\n  npcResidentialInteriorWorldPoint,\n} from "@/game/npc-population-residential-adapter";

describe("NPC residential interior transform", () => {
  it("aligns every supported house type's local doorway with the world threshold on either frontage", () => {
    const worldThreshold = [17.5, 0, -42.25] as const;
    for (const houseTypeId of Object.keys(HOUSE_ROOM_SIZE)) {
      const [width, depth] = HOUSE_ROOM_SIZE[houseTypeId]!;
      const local = houseDoorThreshold(houseTypeId, width, depth);
      for (const frontageSide of [-1, 1] as const) {
        const transform = npcResidentialInteriorTransform({
          houseTypeId,
          frontageSide,
          worldThreshold,
        });
        expect(transform).not.toBeNull();
        const rotationSign = frontageSide === -1 ? -1 : 1;
        const transformedThreshold = [
          transform!.position[0] + local[0] * rotationSign,
          transform!.position[1] + local[1],
          transform!.position[2] + local[2] * rotationSign,
        ];
        expect(transformedThreshold[0]).toBeCloseTo(worldThreshold[0], 8);
        expect(transformedThreshold[1]).toBeCloseTo(worldThreshold[1], 8);
        expect(transformedThreshold[2]).toBeCloseTo(worldThreshold[2], 8);
        expect(transform!.rotationY).toBe(frontageSide === -1 ? Math.PI : 0);
      }
    }
  });

  it("transforms local furniture positions through the same doorway-aligned room orientation", () => {
    const worldThreshold = [17.5, 0, -42.25] as const;
    const localPoint = [1.25, 0.2, -2.5] as const;
    for (const frontageSide of [-1, 1] as const) {
      const transform = npcResidentialInteriorTransform({
        houseTypeId: "bungalow",
        frontageSide,
        worldThreshold,
      })!;
      const worldPoint = npcResidentialInteriorWorldPoint(transform, localPoint);
      const sign = frontageSide === -1 ? -1 : 1;
      expect(worldPoint[0]).toBeCloseTo(transform.position[0] + localPoint[0] * sign, 8);
      expect(worldPoint[1]).toBeCloseTo(transform.position[1] + localPoint[1], 8);
      expect(worldPoint[2]).toBeCloseTo(transform.position[2] + localPoint[2] * sign, 8);
    }
  });

  it("rejects unsupported house types and invalid world thresholds", () => {
    expect(npcResidentialInteriorTransform({
      houseTypeId: "unknown-home",
      frontageSide: 1,
      worldThreshold: [0, 0, 0],
    })).toBeNull();
    expect(npcResidentialInteriorTransform({
      houseTypeId: "bungalow",
      frontageSide: -1,
      worldThreshold: [0, Number.NaN, 0],
    })).toBeNull();
  });
});
