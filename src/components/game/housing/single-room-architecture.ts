import type { FloorBounds } from "./house-blueprints";

/**
 * Architectural-only specification for the OSOGBO LIFE single-room unit.
 * Coordinates are metres in the existing room world: +Y is up, +Z is toward
 * the room's front/cutaway side. Furniture placement data is deliberately absent.
 */
export const SINGLE_ROOM_ARCHITECTURE = {
  id: "single-room",
  units: "metres",
  footprint: { width: 6.8, depth: 5.3 },
  wall: { exteriorThickness: 0.15, clearHeight: 2.8, partitionThickness: 0.1 },
  floor: { slabThickness: 0.15, finishAllowance: 0.025 },
  roof: {
    type: "gable",
    pitchDegrees: 25,
    eavesOverhang: 0.35,
    ridgeAlong: "x",
    ridgeHeightAboveWallTop: 1.25,
  },
  spaces: [
    {
      id: "main-room",
      name: "Single habitable room",
      purpose: "Combined living and sleeping space",
      bounds: { minX: -3.4, maxX: 3.4, minZ: -2.65, maxZ: 2.65 } satisfies FloorBounds,
      enclosed: true,
    },
  ],
  openings: {
    entrance: {
      id: "main-entrance",
      wall: "rear",
      center: 1.496,
      clearWidth: 0.9,
      clearHeight: 2.1,
      opensInto: "main-room",
    },
    windows: [
      {
        id: "west-window",
        wall: "left",
        center: -0.6625,
        clearWidth: 1.4,
        clearHeight: 1.2,
        sillHeight: 0.9,
        ventilation: "primary",
      },
      {
        id: "east-window",
        wall: "right",
        center: 0.6625,
        clearWidth: 1.4,
        clearHeight: 1.2,
        sillHeight: 0.9,
        ventilation: "cross-flow",
      },
    ],
  },
  circulation: {
    entranceClearanceDepth: 1.0,
    requireDirectAccessToMainRoom: true,
    internalDoors: [],
  },
  facilities: {
    privateKitchen: false,
    privateBathroom: false,
    privateToilet: false,
    sharedFacilitiesOutsideUnit: true,
  },
} as const;

export function validateSingleRoomArchitecture() {
  const plan = SINGLE_ROOM_ARCHITECTURE;
  const errors: string[] = [];
  const { width, depth } = plan.footprint;
  const room = plan.spaces[0].bounds;
  if (room.maxX - room.minX !== width) errors.push("Main room width must match the footprint.");
  if (room.maxZ - room.minZ !== depth) errors.push("Main room depth must match the footprint.");
  if (plan.openings.entrance.clearWidth <= 0 || plan.openings.entrance.clearWidth >= width)
    errors.push("Entrance width must be positive and fit the exterior wall.");
  for (const window of plan.openings.windows) {
    if (window.clearWidth <= 0 || window.clearHeight <= 0)
      errors.push(`Window ${window.id} must have positive clear dimensions.`);
    if (window.sillHeight + window.clearHeight >= plan.wall.clearHeight)
      errors.push(`Window ${window.id} must leave wall structure above the opening.`);
  }
  if (plan.openings.windows.length < 2) errors.push("Cross-ventilation requires at least two windows.");
  if (plan.facilities.privateBathroom || plan.facilities.privateKitchen)
    errors.push("Single Room must not contain private kitchen or bathroom facilities.");
  return errors;
}
