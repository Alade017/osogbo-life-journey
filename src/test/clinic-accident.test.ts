import { describe, expect, it } from "vitest";
import {
  CLINIC_FIXTURE_ACTIONS,
  clinicFixtureFootprints,
  clinicFurnitureSolids,
  clinicVisiblePlacements,
} from "@/game/clinic-furniture";

const hasStretcher = (accidentActive: boolean) =>
  clinicVisiblePlacements(accidentActive).some(
    (piece) => piece.fixtureId === "clinic-emergency-bed" && piece.key === "stretcher",
  );

describe("clinic accident furniture", () => {
  it("brings the stretcher out only while an accident is happening", () => {
    expect(hasStretcher(false)).toBe(false);
    expect(hasStretcher(true)).toBe(true);
  });

  it("never blocks walking with the stretcher, even when it is out", () => {
    // The stretcher sits at anchor (6.8, -6.2) + (-2.2, -1.8) in layout metres.
    const [x, z] = [6.8 - 2.2, -6.2 - 1.8];
    const solids = clinicFurnitureSolids();
    const blocked = solids.some(
      (rect) => x >= rect.x && x <= rect.x + rect.width && z >= rect.z && z <= rect.z + rect.depth,
    );
    expect(blocked).toBe(false);
  });

  it("keeps the emergency bed tappable without the stretcher widening its target", () => {
    const footprint = clinicFixtureFootprints()["clinic-emergency-bed"];
    expect(footprint).toBeDefined();
    // The tap target starts beyond the stretcher's x position, so the stretcher is not part of it.
    expect(footprint!.x).toBeGreaterThan(6.8 - 2.2);
  });

  it("offers the emergency treatment only as an accident-only action", () => {
    const action = CLINIC_FIXTURE_ACTIONS["clinic-emergency-bed"]?.find(
      (item) => item.id === "emergency-response",
    );
    expect(action).toBeDefined();
    expect(action?.priceNaira).toBe(0);
    expect(action?.effects).toEqual({ health: 30 });
    expect(action?.requiresAccident).toBe(true);
  });
});
