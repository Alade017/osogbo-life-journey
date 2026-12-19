import housing from "@/data/housing.json";
import type { PopulationDestination } from "./npc-population-movement";
import type { ResidentialRestStation } from "./npc-population-residential-rest";
import type { SanitationStation } from "./npc-population-sanitation";
import { NPC_PURCHASABLE_HOUSE_TYPES, NPC_STANDARD_RESIDENCE_TYPE } from "./npc-population-housing";
import type { HousePlacement, HouseSlot } from "@/components/game/housing/HouseRoomScene";
import { HOUSE_ROOM_SIZE, NPC_STANDARD_EXTERIOR_SIZE, houseDoorThreshold, houseRearDoorCenter, roomPercentToPosition } from "@/components/game/housing/house-room-contract";
import { findRoomPath, furnitureObstacle, roomObstacles } from "./house-navigation";
import type { NeighborhoodObstacle } from "@/game/neighborhood-model";
import type { GroundRect } from "@/game/neighborhood-geometry";
import {
  neighborhoodAssignableCompoundGateApproach,
  NPC_RESIDENTIAL_BOUNDARY_WALL_THICKNESS,
  NPC_RESIDENTIAL_DOORWAY_WIDTH,
  NPC_RESIDENTIAL_HOUSE_REAR_INSET,
  NPC_RESIDENTIAL_PLOT_DEPTH_ALLOWANCE,
  NPC_RESIDENTIAL_PLOT_WIDTH_ALLOWANCE,
} from "@/game/neighborhood-geometry";
import type { NpcNeighborhoodResidenceAssignment } from "./npc-population-neighborhood-residences";
import type { NpcOwnedProperty } from "./npc-population-housing";

type AuthoredHomeSlot = Readonly<{
  id: string;
  slot_type: string;
  x: number;
  y: number;
  z?: number;
}>;

type AuthoredHousingType = Readonly<{
  id: string;
  home_slots?: readonly AuthoredHomeSlot[];
}>;

const HOUSING_TYPES = housing as readonly AuthoredHousingType[];
const ALLOWED_HOME_TYPES = new Set<string>([...NPC_PURCHASABLE_HOUSE_TYPES, "shared-room", NPC_STANDARD_RESIDENCE_TYPE]);

export type NpcResidentialFixture = Readonly<{
  id: string;
  slotId: string;
  kind: "bed" | "seat" | "toilet" | "shower" | "stove";
}>;

export type NpcResidentialInteriorLayout = Readonly<{
  residenceId: string;
  districtId: string;
  houseTypeId: string;
  slots: readonly HouseSlot[];
  placements: readonly HousePlacement[];
  fixtures: readonly NpcResidentialFixture[];
}>;

/**
 * Builds the NPC interior from the same authored housing catalogue used by player homes.
 * It does not create a scene, claim tenancy, or authorize entry; those require a confirmed
 * household property assignment and a mounted scene adapter.
 */
export function npcResidentialInteriorLayout(args: {
  residenceId: string;
  districtId: string;
  houseTypeId: string;
}): NpcResidentialInteriorLayout | null {
  const { residenceId, districtId, houseTypeId } = args;
  if (!residenceId.trim() || !districtId.trim() || !ALLOWED_HOME_TYPES.has(houseTypeId)) return null;
  const definition = HOUSING_TYPES.find((entry) => entry.id === houseTypeId);
  const authoredSlots: readonly AuthoredHomeSlot[] = houseTypeId === NPC_STANDARD_RESIDENCE_TYPE
    ? [
        { id: "npc-standard-bed", slot_type: "bed", x: 34, y: 66 },
        { id: "npc-standard-seat", slot_type: "seat", x: 55, y: 20 },
        { id: "npc-standard-toilet", slot_type: "bathroom", x: 85, y: 15 },
        { id: "npc-standard-shower", slot_type: "bathroom", x: 85, y: 50 },
      ]
    : definition?.home_slots ?? [];
  if (authoredSlots.length === 0) return null;

  const slots: HouseSlot[] = [];
  const placements: HousePlacement[] = [];
  const fixtures: NpcResidentialFixture[] = [];
  const seen = new Set<string>();

  for (const authored of authoredSlots) {
    if (
      !authored ||
      typeof authored.id !== "string" ||
      !authored.id.trim() ||
      typeof authored.slot_type !== "string" ||
      !authored.slot_type.trim() ||
      !Number.isFinite(authored.x) ||
      !Number.isFinite(authored.y) ||
      (authored.z !== undefined && !Number.isFinite(authored.z)) ||
      seen.has(authored.id)
    ) continue;
    seen.add(authored.id);
    const slot: HouseSlot = {
      id: authored.id,
      slot_type: authored.slot_type,
      x: authored.x,
      y: authored.y,
      ...(authored.z === undefined ? {} : { z: authored.z }),
    };
    slots.push(slot);

    const kind: NpcResidentialFixture["kind"] | null =
      authored.slot_type === "bed" || authored.slot_type === "seat"
        ? authored.slot_type
        : authored.slot_type === "kitchen"
          ? "stove"
        : authored.slot_type === "bathroom" && /(?:^|-)toilet$|^bathroom$/.test(authored.id)
          ? "toilet"
          : authored.slot_type === "bathroom" && /shower/i.test(authored.id)
            ? "shower"
            : null;
    if (!kind) continue;
    const itemId =
      kind === "bed" ? "starter-bed" :
      kind === "seat" ? "starter-seat" :
      kind;
    const id = `npc-residence:${residenceId}:fixture:${authored.id}`;
    placements.push({
      id,
      item_id: itemId,
      slot: authored.id,
      art_key: itemId,
      category: "furniture",
      slot_type: authored.slot_type,
      floor: 0,
      rotation_deg: 0,
    });
    fixtures.push({ id, slotId: authored.id, kind });
  }

  if (fixtures.length === 0) return null;
  return { residenceId, districtId, houseTypeId, slots, placements, fixtures };
}

export function npcResidentialRestStation(args: {
  layout: NpcResidentialInteriorLayout;
  fixtureId: string;
  scene: PopulationDestination;
  authorizedNpcIds: readonly string[];
  geometry: Readonly<{
    approach: readonly [number, number];
    anchor: readonly [number, number, number];
    facing: number;
  }>;
}): ResidentialRestStation | null {
  const { layout, fixtureId, scene, authorizedNpcIds, geometry } = args;
  const fixture = layout.fixtures.find((item) => item.id === fixtureId);
  const uniqueAuthorized = [
    ...new Set(authorizedNpcIds.filter((id) => typeof id === "string" && id.trim())),
  ];
  if (
    !fixture ||
    (fixture.kind !== "bed" && fixture.kind !== "seat") ||
    scene.kind !== "district" ||
    scene.districtId !== layout.districtId ||
    uniqueAuthorized.length === 0 ||
    uniqueAuthorized.length !== authorizedNpcIds.length ||
    !geometry.approach.every(Number.isFinite) ||
    !geometry.anchor.every(Number.isFinite) ||
    !Number.isFinite(geometry.facing)
  ) return null;

  return {
    id: fixture.id,
    residenceId: layout.residenceId,
    scene,
    kind: fixture.kind,
    access: fixture.kind === "bed" ? "private" : "shared",
    authorizedNpcIds: uniqueAuthorized,
    approach: [geometry.approach[0], geometry.approach[1]],
    anchor: [geometry.anchor[0], geometry.anchor[1], geometry.anchor[2]],
    facing: geometry.facing,
  };
}

/**
 * Resolves a fixture against the same room geometry and collision pathfinder used by HouseRoom3D.
 * The returned approach is a reachable standing point beside the actual bed/seat footprint.
 */
export function npcResidentialRestStationForFixture(args: {
  layout: NpcResidentialInteriorLayout;
  fixtureId: string;
  scene: PopulationDestination;
  authorizedNpcIds: readonly string[];
}): ResidentialRestStation | null {
  const { layout, fixtureId, scene, authorizedNpcIds } = args;
  const fixture = layout.fixtures.find((item) => item.id === fixtureId);
  const slot = fixture && layout.slots.find((item) => item.id === fixture.slotId);
  const dimensions = HOUSE_ROOM_SIZE[layout.houseTypeId];
  const placement = layout.placements.find((item) => item.id === fixtureId);
  if (!fixture || (fixture.kind !== "bed" && fixture.kind !== "seat") || !slot || !dimensions || !placement) return null;
  const [width, depth] = dimensions;
  const [x, , z] = roomPercentToPosition(slot.x, slot.y, width, depth);
  const obstacles = roomObstacles(
    layout.houseTypeId,
    width,
    depth,
    [...layout.placements],
    [...layout.slots],
    0,
  );
  const footprint = furnitureObstacle(placement, [...layout.slots], width, depth);
  const start = houseDoorThreshold(layout.houseTypeId, width, depth);
  const candidates = [
    [footprint.x, footprint.z + footprint.d / 2 + 0.55],
    [footprint.x + footprint.w / 2 + 0.55, footprint.z],
    [footprint.x, footprint.z - footprint.d / 2 - 0.55],
    [footprint.x - footprint.w / 2 - 0.55, footprint.z],
  ] as const;
  const routes = candidates.flatMap(([approachX, approachZ]) => {
    const route = findRoomPath(start, [approachX, 0.06, approachZ], width, depth, obstacles);
    const endpoint = route?.at(-1);
    if (
      !route?.length ||
      !endpoint ||
      Math.hypot(endpoint[0] - approachX, endpoint[2] - approachZ) > 0.35
    ) return [];
    const distance = route.reduce((total, point, index) => {
      const previous = index === 0 ? start : route[index - 1]!;
      return total + Math.hypot(point[0] - previous[0], point[2] - previous[2]);
    }, 0);
    return [{ endpoint, distance }];
  }).sort((a, b) => a.distance - b.distance);
  const selected = routes[0];
  if (!selected) return null;
  return npcResidentialRestStation({
    layout,
    fixtureId,
    scene,
    authorizedNpcIds,
    geometry: {
      approach: [selected.endpoint[0], selected.endpoint[2]],
      // HouseRoom3D positions its resident's hip at floor level for bed/sitting task poses.
      anchor: [x, 0.06, z],
      // WorldCharacter's default south-facing yaw is zero radians.
      facing: 0,
    },
  });
}

/**
 * Resolves a private bathroom fixture against the same authored room collision map
 * used by player-house navigation. A station exists only when a reachable approach
 * can be found from the actual interior doorway.
 */
export function npcResidentialSanitationStationForFixture(args: {
  layout: NpcResidentialInteriorLayout;
  fixtureId: string;
  scene: PopulationDestination;
  authorizedNpcIds: readonly string[];
}): SanitationStation | null {
  const { layout, fixtureId, scene, authorizedNpcIds } = args;
  const fixture = layout.fixtures.find((item) => item.id === fixtureId);
  const slot = fixture && layout.slots.find((item) => item.id === fixture.slotId);
  const dimensions = HOUSE_ROOM_SIZE[layout.houseTypeId];
  const placement = layout.placements.find((item) => item.id === fixtureId);
  const members = [...new Set(authorizedNpcIds.filter((id) => typeof id === "string" && id.trim()))];
  if (
    !fixture ||
    (fixture.kind !== "toilet" && fixture.kind !== "shower") ||
    !slot || !placement || !dimensions ||
    scene.kind !== "district" || scene.districtId !== layout.districtId ||
    members.length === 0 || members.length !== authorizedNpcIds.length
  ) return null;

  const [width, depth] = dimensions;
  const [x, , z] = roomPercentToPosition(slot.x, slot.y, width, depth);
  const obstacles = roomObstacles(
    layout.houseTypeId, width, depth, [...layout.placements], [...layout.slots], 0,
  );
  const footprint = furnitureObstacle(placement, [...layout.slots], width, depth);
  const start = houseDoorThreshold(layout.houseTypeId, width, depth);
  const candidates = [
    [footprint.x, footprint.z + footprint.d / 2 + 0.55],
    [footprint.x - footprint.w / 2 - 0.55, footprint.z],
    [footprint.x, footprint.z - footprint.d / 2 - 0.55],
    [footprint.x + footprint.w / 2 + 0.55, footprint.z],
  ] as const;
  const routes = candidates.flatMap(([approachX, approachZ]) => {
    const route = findRoomPath(start, [approachX, 0.06, approachZ], width, depth, obstacles);
    const endpoint = route?.at(-1);
    if (!route?.length || !endpoint ||
        Math.hypot(endpoint[0] - approachX, endpoint[2] - approachZ) > 0.35) return [];
    const distance = route.reduce((total, point, index) => {
      const previous = index === 0 ? start : route[index - 1]!;
      return total + Math.hypot(point[0] - previous[0], point[2] - previous[2]);
    }, 0);
    return [{ endpoint, distance }];
  }).sort((a, b) => a.distance - b.distance);
  const selected = routes[0];
  if (!selected) return null;

  const approach: [number, number] = [selected.endpoint[0], selected.endpoint[2]];
  return {
    id: fixture.id,
    facilityId: `npc-residence:${layout.residenceId}`,
    residenceId: layout.residenceId,
    scene,
    kind: fixture.kind,
    authorizedNpcIds: members,
    privateUse: true,
    approach,
    // Toileting is seated on the authored toilet; showering remains at its clear approach point.
    anchor: fixture.kind === "toilet"
      ? [x, 0.42, z]
      : [approach[0], 0.06, approach[1]],
  };
}

export type NpcResidentialCookingStation = Readonly<{
  id: string;
  residenceId: string;
  scene: PopulationDestination;
  authorizedNpcIds: readonly string[];
  /** Reachable standing position beside the actual authored stove. */
  approach: readonly [number, number];
  /** Actor hip anchor in room-local metres, sampled by the cooking observer. */
  anchor: readonly [number, number, number];
  facing: number;
  furnitureType: "stove";
}>;

/** Resolve only an authored kitchen slot rendered with the existing stove asset. */
export function npcResidentialCookingStationForFixture(args: {
  layout: NpcResidentialInteriorLayout;
  fixtureId: string;
  scene: PopulationDestination;
  authorizedNpcIds: readonly string[];
}): NpcResidentialCookingStation | null {
  const { layout, fixtureId, scene, authorizedNpcIds } = args;
  const fixture = layout.fixtures.find((item) => item.id === fixtureId);
  const slot = fixture && layout.slots.find((item) => item.id === fixture.slotId);
  const placement = layout.placements.find((item) => item.id === fixtureId);
  const dimensions = HOUSE_ROOM_SIZE[layout.houseTypeId];
  const members = [...new Set(authorizedNpcIds.filter((id) => typeof id === "string" && id.trim()))];
  if (!fixture || fixture.kind !== "stove" || !slot || slot.slot_type !== "kitchen" ||
      !placement || placement.item_id !== "stove" || !dimensions ||
      scene.kind !== "district" || scene.districtId !== layout.districtId ||
      members.length === 0 || members.length !== authorizedNpcIds.length) return null;

  const footprint = furnitureObstacle(placement, [...layout.slots], dimensions[0], dimensions[1]);
  const obstacles = roomObstacles(layout.houseTypeId, dimensions[0], dimensions[1],
    [...layout.placements], [...layout.slots], 0);
  const start = houseDoorThreshold(layout.houseTypeId, dimensions[0], dimensions[1]);
  const candidates = [
    [footprint.x, footprint.z + footprint.d / 2 + 0.55],
    [footprint.x - footprint.w / 2 - 0.55, footprint.z],
    [footprint.x, footprint.z - footprint.d / 2 - 0.55],
    [footprint.x + footprint.w / 2 + 0.55, footprint.z],
  ] as const;
  const routes = candidates.flatMap(([x, z]) => {
    const route = findRoomPath(start, [x, 0.06, z], dimensions[0], dimensions[1], obstacles);
    const endpoint = route?.at(-1);
    if (!route?.length || !endpoint || Math.hypot(endpoint[0] - x, endpoint[2] - z) > 0.35) return [];
    const distance = route.reduce((total, point, index) => {
      const previous = index === 0 ? start : route[index - 1]!;
      return total + Math.hypot(point[0] - previous[0], point[2] - previous[2]);
    }, 0);
    return [{ approach: [endpoint[0], endpoint[2]] as const, distance }];
  }).sort((a, b) => a.distance - b.distance);
  const selected = routes[0];
  if (!selected) return null;
  const [slotX, , slotZ] = roomPercentToPosition(slot.x, slot.y, dimensions[0], dimensions[1]);
  return {
    id: fixture.id,
    residenceId: layout.residenceId,
    scene,
    authorizedNpcIds: members,
    approach: selected.approach,
    anchor: [selected.approach[0], 0.06, selected.approach[1]],
    // Face the stove from the reachable standing position.
    facing: Math.atan2(slotX - selected.approach[0], slotZ - selected.approach[1]),
    furnitureType: "stove",
  };
}

export type NpcResidentialPortal = Readonly<{
  residenceId: string;
  householdId: string;
  lotId: string;
  districtId: string;
  sceneSlug: string;
  obstacleId: string;
  houseTypeId: string;
  /** Gate crossing point in authored neighborhood-area coordinates. */
  gate: Readonly<{ x: number; y: number }>;
  /** Safe courtyard approach behind the rendered gate, in area coordinates. */
  courtyardApproach: Readonly<{ x: number; y: number }>;
  /** Door plane in authored neighborhood-area coordinates, on the south face of the house. */
  exteriorDoorway: Readonly<{ x: number; y: number; width: number }>;
  /** Interior door threshold in the house renderer's local X/Y/Z coordinates. */
  interiorThreshold: readonly [number, number, number];
  /** Room origin relative to the compound centre, in metres; Y rotation faces the room door south. */
  roomTransform: Readonly<{ position: readonly [number, number, number]; rotationY: number }>;
  floor: 0;
  restStation: ResidentialRestStation;
  sanitationStations: readonly SanitationStation[];
  /** Authored household seats; meal consumption never uses a decorative or invented table. */
  diningStations: readonly ResidentialRestStation[];
  cookingStations: readonly NpcResidentialCookingStation[];
}>;

/**
 * Minimum outer plot dimensions for a full-scale authored house plus boundary walls and
 * a usable south-facing courtyard. These are metres, not neighborhood-area coordinates.
 */
export function npcResidentialPlotRequirements(houseTypeId: string): Readonly<{
  width: number;
  depth: number;
}> | null {
  if (houseTypeId === NPC_STANDARD_RESIDENCE_TYPE) {
    // Plot allocation follows the compact exterior shell, not the larger walkable interior.
    const [width, depth] = NPC_STANDARD_EXTERIOR_SIZE;
    return {
      width: width + NPC_RESIDENTIAL_PLOT_WIDTH_ALLOWANCE,
      depth: depth + NPC_RESIDENTIAL_PLOT_DEPTH_ALLOWANCE,
    };
  }
  const dimensions = HOUSE_ROOM_SIZE[houseTypeId];
  if (!ALLOWED_HOME_TYPES.has(houseTypeId) || !dimensions) return null;
  const [width, depth] = dimensions;
  return {
    width: width + NPC_RESIDENTIAL_PLOT_WIDTH_ALLOWANCE,
    depth: depth + NPC_RESIDENTIAL_PLOT_DEPTH_ALLOWANCE,
  };
}

const insideBounds = (point: Readonly<{ x: number; y: number }>, bounds: GroundRect) =>
  point.x >= bounds.left &&
  point.x <= bounds.left + bounds.width &&
  point.y >= bounds.top &&
  point.y <= bounds.top + bounds.height;

/**
 * Creates a portal only when the assigned household owns this exact rendered compound,
 * its south gate is supplied by the shared compound geometry, and a ground-floor fixture
 * is reachable from the authored house doorway. Coordinates remain in their own scene spaces.
 */
export function npcResidentialPortalForAssignment(args: {
  assignment: NpcNeighborhoodResidenceAssignment;
  property: NpcOwnedProperty;
  obstacle: NeighborhoodObstacle;
  layout: NpcResidentialInteriorLayout;
  areaBounds: GroundRect;
  neighborhoodUnit: number;
}): NpcResidentialPortal | null {
  const { assignment, property, obstacle, layout, areaBounds, neighborhoodUnit } = args;
  const members = assignment.memberNpcIds;
  if (
    assignment.ownerType !== "npc-household" ||
    !assignment.residenceId.trim() ||
    !assignment.householdId.trim() ||
    !assignment.districtId.trim() ||
    !assignment.sceneSlug.trim() ||
    !assignment.obstacleId.trim() ||
    assignment.lotId !== `neighborhood-residence:${assignment.sceneSlug}:${assignment.obstacleId}` ||
    property.ownerType !== "npc-household" ||
    property.id !== `npc-property:${assignment.lotId}` ||
    !Number.isSafeInteger(property.purchasePriceMinor) ||
    property.purchasePriceMinor <= 0 ||
    !Number.isSafeInteger(property.purchasedAtMinute) ||
    property.purchasedAtMinute < 0 ||
    property.householdId !== assignment.householdId ||
    property.lotId !== assignment.lotId ||
    property.districtId !== assignment.districtId ||
    property.houseTypeId !== layout.houseTypeId ||
    layout.residenceId !== assignment.residenceId ||
    layout.districtId !== assignment.districtId ||
    obstacle.id !== assignment.obstacleId ||
    obstacle.kind !== "compound" ||
    obstacle.residentialOwnership !== "assignable" ||
    obstacle.visualManaged ||
    ![obstacle.x, obstacle.y, obstacle.width, obstacle.height].every(Number.isFinite) ||
    obstacle.width <= 0 ||
    obstacle.height <= 0 ||
    ![areaBounds.left, areaBounds.top, areaBounds.width, areaBounds.height].every(Number.isFinite) ||
    areaBounds.width <= 0 ||
    areaBounds.height <= 0 ||
    !Number.isFinite(neighborhoodUnit) ||
    neighborhoodUnit <= 0 ||
    members.length === 0 ||
    members.some((id) => !id.trim()) ||
    new Set(members).size !== members.length
  ) return null;

  // This is the same geometry function used to route NPCs through the visible compound gate.
  const interiorDimensions = HOUSE_ROOM_SIZE[layout.houseTypeId];
  const exteriorDimensions = layout.houseTypeId === NPC_STANDARD_RESIDENCE_TYPE
    ? NPC_STANDARD_EXTERIOR_SIZE
    : interiorDimensions;
  const courtyardApproach = exteriorDimensions
    ? neighborhoodAssignableCompoundGateApproach(obstacle, neighborhoodUnit, exteriorDimensions)
    : null;
  const gate = { x: obstacle.x, y: obstacle.y + obstacle.height / 2 };
  if (
    !courtyardApproach ||
    !insideBounds(gate, areaBounds) ||
    !insideBounds(courtyardApproach, areaBounds)
  ) return null;

  const plotRequirements = npcResidentialPlotRequirements(layout.houseTypeId);
  if (
    !interiorDimensions ||
    !exteriorDimensions ||
    !plotRequirements ||
    obstacle.width * neighborhoodUnit < plotRequirements.width ||
    obstacle.height * neighborhoodUnit < plotRequirements.depth
  ) return null;
  const interiorThreshold = houseDoorThreshold(layout.houseTypeId, ...interiorDimensions);
  const exteriorHouseDepth = exteriorDimensions[1];
  const houseFrontOffset = -obstacle.height / 2 +
    NPC_RESIDENTIAL_BOUNDARY_WALL_THICKNESS / neighborhoodUnit +
    exteriorHouseDepth / neighborhoodUnit +
    NPC_RESIDENTIAL_HOUSE_REAR_INSET / neighborhoodUnit;
  const exteriorDoorway = {
    x: obstacle.x,
    y: obstacle.y + houseFrontOffset,
    width: NPC_RESIDENTIAL_DOORWAY_WIDTH / neighborhoodUnit,
  };
  // Rotate the room 180° so its rear entrance faces the compound's south-facing front door.
  // The room's rear wall sits at +depth/2 after rotation; align it with the rendered house front.
  const roomTransform = {
    position: [
      houseRearDoorCenter(layout.houseTypeId, interiorDimensions[0]),
      0,
      // Keep the interior doorway aligned to the compact shell while allowing the room to extend inward.
      houseFrontOffset * neighborhoodUnit - interiorDimensions[1] / 2,
    ] as const,
    rotationY: Math.PI,
  } as const;
  if (
    !interiorThreshold.every(Number.isFinite) ||
    ![exteriorDoorway.x, exteriorDoorway.y, exteriorDoorway.width, ...roomTransform.position].every(Number.isFinite) ||
    exteriorDoorway.width <= 0
  ) return null;
  const scene: PopulationDestination = {
    kind: "district",
    districtId: assignment.districtId,
    locationSlug: null,
    landmarkId: null,
  };
  const bed = layout.fixtures.find((fixture) => fixture.kind === "bed");
  const restStation = bed && npcResidentialRestStationForFixture({
    layout,
    fixtureId: bed.id,
    scene,
    authorizedNpcIds: members,
  });
  if (!restStation || restStation.residenceId !== assignment.residenceId) return null;
  const cookingStations = layout.fixtures.flatMap((fixture) => {
    if (fixture.kind !== "stove") return [];
    const station = npcResidentialCookingStationForFixture({
      layout, fixtureId: fixture.id, scene, authorizedNpcIds: members,
    });
    return station ? [station] : [];
  });
  const diningStations = layout.fixtures.flatMap((fixture) => {
    if (fixture.kind !== "seat") return [];
    const station = npcResidentialRestStationForFixture({
      layout, fixtureId: fixture.id, scene, authorizedNpcIds: members,
    });
    return station?.kind === "seat" ? [station] : [];
  });
  const sanitationStations = layout.fixtures.flatMap((fixture) => {
    if (fixture.kind !== "toilet" && fixture.kind !== "shower") return [];
    const station = npcResidentialSanitationStationForFixture({
      layout,
      fixtureId: fixture.id,
      scene,
      authorizedNpcIds: members,
    });
    return station ? [station] : [];
  });

  return {
    residenceId: assignment.residenceId,
    householdId: assignment.householdId,
    lotId: assignment.lotId,
    districtId: assignment.districtId,
    sceneSlug: assignment.sceneSlug,
    obstacleId: assignment.obstacleId,
    houseTypeId: layout.houseTypeId,
    gate,
    courtyardApproach,
    exteriorDoorway,
    interiorThreshold,
    roomTransform,
    floor: 0,
    restStation,
    sanitationStations,
    diningStations,
    cookingStations,
  };
}


/** Room-local furniture blockers reused by the neighborhood actor pathfinder while a home is open. */
export function npcResidentialInteriorFurnitureObstacles(
  layout: NpcResidentialInteriorLayout,
): readonly Readonly<{ x: number; z: number; width: number; depth: number }>[] {
  const dimensions = HOUSE_ROOM_SIZE[layout.houseTypeId];
  if (!dimensions) return [];
  return roomObstacles(
    layout.houseTypeId,
    dimensions[0],
    dimensions[1],
    [...layout.placements],
    [...layout.slots],
    0,
  )
    .filter((obstacle) => !obstacle.wall)
    .map((obstacle) => ({
      x: obstacle.x,
      z: obstacle.z,
      width: obstacle.w,
      depth: obstacle.d,
    }));
}

/** Convert room-local X/Z into the authored neighborhood-area coordinate system. */
export function npcResidentialRoomPointToArea(args: {
  portal: NpcResidentialPortal;
  obstacle: Readonly<{ x: number; y: number }>;
  neighborhoodUnit: number;
  localX: number;
  localZ: number;
}): Readonly<{ x: number; y: number }> | null {
  const { portal, obstacle, neighborhoodUnit, localX, localZ } = args;
  if (
    !Number.isFinite(neighborhoodUnit) ||
    neighborhoodUnit <= 0 ||
    ![obstacle.x, obstacle.y, localX, localZ, ...portal.roomTransform.position].every(Number.isFinite)
  ) return null;
  const angle = portal.roomTransform.rotationY;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  const worldX = portal.roomTransform.position[0] + cosine * localX + sine * localZ;
  const worldZ = portal.roomTransform.position[2] - sine * localX + cosine * localZ;
  return {
    x: obstacle.x + worldX / neighborhoodUnit,
    y: obstacle.y + worldZ / neighborhoodUnit,
  };
}
