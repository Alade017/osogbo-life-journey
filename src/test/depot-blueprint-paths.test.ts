import { describe, expect, it } from "vitest";
import { fishDepot, fishDepotRoute, fishDepotStops } from "@/game/fish-depot";
import { FISH_MARKET, fishMarketRoute } from "@/game/fish-market-lot";
import { hardwareDepot, hardwareDepotRoute, hardwareDepotStops } from "@/game/hardware-depot";
import { wholesaleDepot } from "@/game/wholesale-depot";

describe("depot blueprint paths", () => {
  it("connects both depot doors to the Fish Market courtyard", () => {
    for (const door of Object.values(fishDepot.doors)) {
      expect(fishMarketRoute(FISH_MARKET.spawn, door.outside, false)).not.toBeNull();
      expect(fishMarketRoute(door.outside, FISH_MARKET.porch, false)).not.toBeNull();
    }
  });

  it("connects each wholesale stop, including the cold room, to both exits", () => {
    for (const stop of fishDepotStops) {
      for (const door of Object.values(fishDepot.doors)) {
        expect(fishDepotRoute(door.inside, stop.point), stop.label).not.toBeNull();
      }
    }
    const { x, z } = fishDepot.displays[0]!;
    expect(fishDepotRoute(fishDepot.doors.market.inside, [x, z])).toBeNull();
  });

  it("connects the hardware gate and both doors to the relevant showroom and yard stops", () => {
    for (const door of Object.values(wholesaleDepot.doors)) {
      for (const stop of hardwareDepotStops.showroom) {
        expect(
          hardwareDepotRoute("showroom", door.showroom, stop.point),
          stop.label,
        ).not.toBeNull();
      }
      expect(hardwareDepotRoute("compound", wholesaleDepot.spawn, door.compound)).not.toBeNull();
      for (const stop of hardwareDepotStops.compound) {
        expect(
          hardwareDepotRoute("compound", door.compound, stop.point),
          stop.label,
        ).not.toBeNull();
      }
    }
    const { x, z } = hardwareDepot.materials[0]!;
    expect(
      hardwareDepotRoute("showroom", wholesaleDepot.doors.entrance.showroom, [x, z]),
    ).toBeNull();
  });
});
