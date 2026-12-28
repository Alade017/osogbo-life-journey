import { describe, expect, it } from "vitest";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import {
  CLINIC_FIXTURE_ANCHORS,
  CLINIC_FIXTURE_MODELS,
  clinicFurnitureSolids,
} from "@/game/clinic-furniture";
import {
  CLINIC_SOLIDS,
  CLINIC_SPAWN,
  CLINIC_STABLE_APPROACH,
} from "@/game/community-clinic-layout";
import { canWalkClinic } from "@/game/clinic-navigation";

describe("clinic furniture", () => {
  it("anchors match the community clinic fixture positions", () => {
    const design = getLocationVenueDesign("community-clinic", "Clinic");
    for (const fixture of design.fixtures) {
      if (!(fixture.id in CLINIC_FIXTURE_MODELS)) continue;
      expect(CLINIC_FIXTURE_ANCHORS[fixture.id]).toEqual(fixture.position);
    }
  });

  it("blocks the floor where each model sits", () => {
    expect(CLINIC_SOLIDS).toEqual(clinicFurnitureSolids());
    expect(CLINIC_SOLIDS.length).toBeGreaterThan(0);
    const first = CLINIC_SOLIDS[0];
    if (!first) throw new Error("expected furniture solids");
    const centre: [number, number] = [first.x + first.width / 2, first.z + first.depth / 2];
    expect(canWalkClinic(centre)).toBe(false);
  });

  it("keeps the spawn and stable approach points walkable", () => {
    expect(canWalkClinic(CLINIC_SPAWN as [number, number])).toBe(true);
    expect(canWalkClinic(CLINIC_STABLE_APPROACH.reception as [number, number])).toBe(true);
    expect(canWalkClinic(CLINIC_STABLE_APPROACH.waiting as [number, number])).toBe(true);
    expect(canWalkClinic(CLINIC_STABLE_APPROACH.exam as [number, number])).toBe(true);
  });
});
