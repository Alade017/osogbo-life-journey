import { describe, expect, it } from "vitest";
import {
  FUEL_AND_GO,
  fuelIslands,
  fuelParking,
  fuelRoute,
  martFixtures,
} from "@/game/fuel-and-go-lot";

describe("Fuel and Go station routes", () => {
  it("connects the pumps and rear mini-mart while avoiding parked cars", () => {
    expect(fuelRoute(FUEL_AND_GO.spawn, FUEL_AND_GO.porch, false)).not.toBeNull();
    for (const pump of fuelIslands) {
      expect(fuelRoute(FUEL_AND_GO.spawn, pump.approach, false)?.at(-1)).toEqual(pump.approach);
      expect(fuelRoute(pump.approach, FUEL_AND_GO.porch, false)).not.toBeNull();
      expect(fuelRoute(FUEL_AND_GO.spawn, [pump.x, pump.z], false)).toBeNull();
    }
    for (const [x, z] of fuelParking)
      expect(fuelRoute(FUEL_AND_GO.spawn, [x, z], false)).toBeNull();
  });
  it("connects the shelves and checkout and reserves the office for staff", () => {
    for (const item of martFixtures) {
      expect(fuelRoute(FUEL_AND_GO.shop, item.approach, true)?.at(-1), item.label).toEqual(
        item.approach,
      );
      expect(fuelRoute(item.approach, FUEL_AND_GO.shop, true)).not.toBeNull();
      expect(fuelRoute(FUEL_AND_GO.shop, [item.x, item.z], true)).toBeNull();
    }
    expect(fuelRoute(FUEL_AND_GO.shop, [5.4, -11.75], true)).toBeNull();
  });
});
