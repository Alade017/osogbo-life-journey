import { describe, expect, it } from "vitest";
import { districtParts, parkingParts } from "@/components/district/district-builders";
import { OLAIYA_JUNCTION } from "@/game/districts/olaiya-junction";
import { COMMERCIAL_VEHICLE_ASSETS, SERVICE_VEHICLE_ASSETS } from "@/data/vehicle-assets";
import { getShowroomModels } from "@/data/showroom-models";
import vehicleDimensions from "@/data/showroom-vehicle-dimensions.json";

describe("district vehicle placement policy", () => {
  it("does not synthesize parked or transit vehicles in district scenery", () => {
    const parts = districtParts(OLAIYA_JUNCTION);
    expect("vehicles" in parts).toBe(false);
    expect("privateCars" in parts).toBe(false);
    expect("kekes" in parts).toBe(false);
  });

  it("reserves commercial and service vehicle GLB slots without substituting owned cars", () => {
    expect(COMMERCIAL_VEHICLE_ASSETS).toEqual({ keke: null, korope: null, okada: null });
    expect(SERVICE_VEHICLE_ASSETS).toEqual({ truck: null, ambulance: null });
  });

  it("keeps the full PrimeRide catalogue available as owned-vehicle models", () => {
    const models = getShowroomModels("car-dealership");
    expect(models).toHaveLength(20);
    expect(new Set(models.map((model) => model.id)).size).toBe(models.length);
    for (const model of models) {
      expect(vehicleDimensions).toHaveProperty(model.id);
      expect(model.url).toBe(`/models/showrooms/${model.id}.glb`);
    }
  });

  it("keeps parking bays as infrastructure without decorative vehicle meshes", () => {
    const parking = OLAIYA_JUNCTION.yards.find((yard) => yard.kind === "parking");
    expect(parking).toBeDefined();
    const parts = parkingParts(parking!);
    expect(parts.every((part) => part.kind === "box")).toBe(true);
  });
});
