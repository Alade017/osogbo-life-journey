import { describe, expect, it } from "vitest";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import {
  CLINIC_FIXTURE_ANCHORS,
  CLINIC_FIXTURE_MODELS,
  clinicFurnitureSolids,
} from "@/game/clinic-furniture";
import {
  CLINIC_ROOMS,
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

function overlaps(a: { x: number; z: number; width: number; depth: number }, b: typeof a) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.z < b.z + b.depth && b.z < a.z + a.depth;
}

describe("clinic furniture placement", () => {
  const solids = clinicFurnitureSolids();

  it("keeps every piece inside the building", () => {
    for (const piece of solids) {
      expect(piece.x).toBeGreaterThanOrEqual(-10);
      expect(piece.z).toBeGreaterThanOrEqual(-12);
      expect(piece.x + piece.width).toBeLessThanOrEqual(10);
      expect(piece.z + piece.depth).toBeLessThanOrEqual(12);
    }
  });

  it("does not let two pieces overlap", () => {
    solids.forEach((piece, index) =>
      solids.slice(index + 1).forEach((other) => expect(overlaps(piece, other)).toBe(false)),
    );
  });

  it("keeps every doorway clear", () => {
    for (const room of CLINIC_ROOMS) {
      const [cx, cz] = room.door.center;
      const wide = room.door.width;
      const doorway =
        room.door.side === "north" || room.door.side === "south"
          ? { x: cx - wide / 2, z: cz - 0.6, width: wide, depth: 1.2 }
          : { x: cx - 0.6, z: cz - wide / 2, width: 1.2, depth: wide };
      for (const piece of solids) expect(overlaps(doorway, piece)).toBe(false);
    }
  });
});
