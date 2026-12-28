import town from "@/data/osogbo-town.json";
import type { NeighborhoodArea } from "./neighborhood-model";
import { residentialCompoundsForArea, type ResidentialCompoundDefinition } from "./npc-population-residences";
import type { HousePlacement } from "@/components/game/housing/HouseRoomScene";
import { HOUSE_ROOM_SIZE, roomPercentToPosition } from "@/components/game/housing/house-room-contract";
import { HOUSING, type HouseType } from "./housing/eligibility";
import type { PopulationDestination } from "./npc-population-movement";
import type { ResidentialRestStation } from "./npc-population-residential-rest";
import type { NpcResidentialPortal } from "./npc-population-residential-visit";

export type NpcResidentialFixture = Readonly<{
  id: string;
  itemId: string;
  artKey: string;
  slotId: string;
  fixtureKind: "bed" | "seat" | "fixture";
  slotType: string;
  floor: number;
  xPercent: number;
  yPercent: number;
  approachXPercent: number;
  approachYPercent: number;
  rotationDeg: number;
  facingDeg: number;
  accessMode: "private" | "shared";
}>;

export type NpcResidentialSceneRecord = Readonly<{
  residenceId: string;
  householdId: string;
  lotId: string;
  compoundId: string;
  locationId: string;
  districtId: string;
  sceneSlug: string;
  obstacleId: string;
  houseTypeId: string;
  houseType: HouseType;
  propertyId: string | null;
  fixtures: readonly NpcResidentialFixture[];
  placements: readonly HousePlacement[];
  authorizedNpcIds: readonly string[];
}>;

const districtIds = new Set<string>(town.districts.map((district) => district.id));
const houseTypes = new Map(HOUSING.map((house) => [house.id, house]));
const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const nonEmpty = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;
const finitePercent = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100;
const finiteRotation = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 && value < 360;

/** Parse a row returned by public.npc_residential_scene_data.
 * Invalid rows and fixtures are rejected instead of inventing fallback geometry or furniture.
 */
export function parseNpcResidentialSceneRecord(value: unknown): NpcResidentialSceneRecord | null {
  if (!isRecord(value)) return null;
  const {
    residence_id,
    household_id,
    lot_id,
    compound_id,
    location_id,
    district_id,
    scene_slug,
    obstacle_id,
    house_type_id,
    property_id,
    fixtures: rawFixtures,
    authorized_npc_ids: rawAuthorizedNpcIds,
  } = value;

  if (
    !nonEmpty(residence_id) ||
    !nonEmpty(household_id) ||
    !nonEmpty(lot_id) ||
    !nonEmpty(compound_id) ||
    !nonEmpty(location_id) ||
    !nonEmpty(district_id) ||
    !districtIds.has(district_id) ||
    !nonEmpty(scene_slug) ||
    !nonEmpty(obstacle_id) ||
    compound_id !== `${district_id}:${scene_slug}:${obstacle_id}` ||
    !nonEmpty(house_type_id) ||
    (property_id !== null && property_id !== undefined && !nonEmpty(property_id)) ||
    !Array.isArray(rawFixtures) ||
    !Array.isArray(rawAuthorizedNpcIds)
  ) return null;

  const houseType = houseTypes.get(house_type_id);
  if (!houseType?.home_slots?.length) return null;
  const slotsById = new Map(houseType.home_slots.map((slot) => [slot.id, slot]));
  const seenFixtureIds = new Set<string>();
  const seenSlots = new Set<string>();
  const fixtures: NpcResidentialFixture[] = [];

  for (const raw of rawFixtures) {
    if (!isRecord(raw)) return null;
    const {
      id, item_id, slot_id, fixture_kind, category, art_key, slot_type,
      access_mode, floor, x_percent, y_percent, approach_x_percent,
      approach_y_percent, rotation_deg, facing_deg,
    } = raw;
    if (
      !nonEmpty(id) || seenFixtureIds.has(id) ||
      !nonEmpty(item_id) || !nonEmpty(slot_id) ||
      category !== "furniture" || !nonEmpty(art_key) || !nonEmpty(slot_type) ||
      !["bed", "seat", "fixture"].includes(String(fixture_kind)) ||
      !["private", "shared"].includes(String(access_mode)) ||
      typeof floor !== "number" || !Number.isInteger(floor) || floor < 0 || floor >= houseType.floors ||
      !finitePercent(x_percent) || !finitePercent(y_percent) ||
      !finitePercent(approach_x_percent) || !finitePercent(approach_y_percent) ||
      !finiteRotation(rotation_deg) || !finiteRotation(facing_deg)
    ) return null;

    const slot = slotsById.get(slot_id);
    const slotKey = `${floor}:${slot_id}`;
    if (!slot || slot.slot_type !== slot_type || seenSlots.has(slotKey)) return null;
    if ((fixture_kind === "bed" && (slot_type !== "bed" || access_mode !== "private")) ||
        (fixture_kind === "seat" && slot_type !== "seat")) return null;

    seenFixtureIds.add(id);
    seenSlots.add(slotKey);
    fixtures.push({
      id,
      itemId: item_id,
      artKey: art_key,
      slotId: slot_id,
      fixtureKind: fixture_kind as NpcResidentialFixture["fixtureKind"],
      slotType: slot_type,
      floor,
      xPercent: x_percent,
      yPercent: y_percent,
      approachXPercent: approach_x_percent,
      approachYPercent: approach_y_percent,
      rotationDeg: rotation_deg,
      facingDeg: facing_deg,
      accessMode: access_mode as NpcResidentialFixture["accessMode"],
    });
  }

  const authorizedNpcIds = rawAuthorizedNpcIds.filter(nonEmpty);
  if (
    authorizedNpcIds.length === 0 ||
    authorizedNpcIds.length !== rawAuthorizedNpcIds.length ||
    new Set(authorizedNpcIds).size !== authorizedNpcIds.length ||
    !fixtures.some((fixture) => fixture.floor === 0 && fixture.fixtureKind === "bed" && fixture.accessMode === "private") ||
    !fixtures.some((fixture) => fixture.floor === 0 && fixture.fixtureKind === "seat")
  ) return null;

  const placements: HousePlacement[] = fixtures.map((fixture) => ({
    id: fixture.id,
    item_id: fixture.itemId,
    slot: fixture.slotId,
    x: fixture.xPercent,
    y: fixture.yPercent,
    rotation_deg: fixture.rotationDeg,
    floor: fixture.floor,
    art_key: fixture.artKey,
    category: "furniture",
    slot_type: fixture.slotType,
  }));

  return {
    residenceId: residence_id,
    householdId: household_id,
    lotId: lot_id,
    compoundId: compound_id,
    locationId: location_id,
    districtId: district_id,
    sceneSlug: scene_slug,
    obstacleId: obstacle_id,
    houseTypeId: house_type_id,
    houseType,
    propertyId: property_id == null ? null : property_id as string,
    fixtures,
    placements,
    authorizedNpcIds,
  };
}

export function parseNpcResidentialSceneRecords(
  rows: readonly unknown[],
): readonly NpcResidentialSceneRecord[] {
  const records = rows.flatMap((row) => {
    const parsed = parseNpcResidentialSceneRecord(row);
    return parsed ? [parsed] : [];
  });
  const count = (values: readonly string[]) => {
    const counts = new Map<string, number>();
    for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
    return counts;
  };
  const residenceCounts = count(records.map((record) => record.residenceId));
  const householdCounts = count(records.map((record) => record.householdId));
  const lotCounts = count(records.map((record) => record.lotId));
  const compoundCounts = count(records.map((record) => record.compoundId));
  const propertyCounts = count(
    records.flatMap((record) => record.propertyId ? [record.propertyId] : []),
  );
  const npcCounts = count(records.flatMap((record) => record.authorizedNpcIds));

  // Reject every participant in a conflict. Keeping the first row would make the
  // mounted residence depend on unspecified database result ordering.
  return records.filter((record) =>
    residenceCounts.get(record.residenceId) === 1 &&
    householdCounts.get(record.householdId) === 1 &&
    lotCounts.get(record.lotId) === 1 &&
    compoundCounts.get(record.compoundId) === 1 &&
    (!record.propertyId || propertyCounts.get(record.propertyId) === 1) &&
    record.authorizedNpcIds.every((npcId) => npcCounts.get(npcId) === 1)
  );
}


export type NpcResidentialPortalGeometry = Readonly<{
  gate: Readonly<{ x: number; y: number }>;
  courtyardApproach: Readonly<{ x: number; y: number }>;
  interiorThreshold: readonly [number, number, number];
}>;

/** Convert database-authored fixture percentages through the shared room geometry. */
export function toNpcResidentialRestStations(
  record: NpcResidentialSceneRecord,
): readonly ResidentialRestStation[] {
  const roomSize = HOUSE_ROOM_SIZE[record.houseTypeId];
  if (!roomSize) return [];
  const [width, depth] = roomSize;
  const scene: PopulationDestination = {
    kind: "district",
    districtId: record.districtId,
    locationSlug: null,
    landmarkId: null,
  };
  return record.fixtures.flatMap((fixture) => {
    // The current residential visit/portal contract mounts ground-floor interiors only.
    // Keep upstairs furniture in the room placements, but never route an NPC to it
    // until the visit state machine and floor-transition adapter support floor 1.
    if (fixture.floor !== 0 || (fixture.fixtureKind !== "bed" && fixture.fixtureKind !== "seat")) return [];
    const anchor = roomPercentToPosition(fixture.xPercent, fixture.yPercent, width, depth);
    const approach = roomPercentToPosition(
      fixture.approachXPercent,
      fixture.approachYPercent,
      width,
      depth,
    );
    return [{
      id: fixture.id,
      residenceId: record.residenceId,
      scene,
      kind: fixture.fixtureKind,
      access: fixture.accessMode,
      authorizedNpcIds: record.authorizedNpcIds,
      approach: [approach[0], approach[2]] as const,
      anchor,
      facing: (fixture.facingDeg * Math.PI) / 180,
    }];
  });
}

/** Scene-authored gate/threshold geometry is supplied by the mounted neighbourhood adapter. */
export function toNpcResidentialPortal(
  record: NpcResidentialSceneRecord,
  geometry: NpcResidentialPortalGeometry,
): NpcResidentialPortal | null {
  const stations = toNpcResidentialRestStations(record);
  const bedStation = stations.find((station) => station.kind === "bed" && station.access === "private");
  if (
    !bedStation ||
    ![geometry.gate.x, geometry.gate.y, geometry.courtyardApproach.x,
      geometry.courtyardApproach.y, ...geometry.interiorThreshold].every(Number.isFinite)
  ) return null;
  return {
    residenceId: record.residenceId,
    compoundId: record.compoundId,
    householdId: record.householdId,
    lotId: record.lotId,
    districtId: record.districtId,
    sceneSlug: record.sceneSlug,
    houseTypeId: record.houseTypeId,
    floor: 0,
    gate: { ...geometry.gate },
    courtyardApproach: { ...geometry.courtyardApproach },
    interiorThreshold: [...geometry.interiorThreshold] as [number, number, number],
    restStation: {
      id: bedStation.id,
      residenceId: record.residenceId,
      authorizedNpcIds: record.authorizedNpcIds,
    },
  };
}


export type NpcResidentialSceneMatch = Readonly<{
  record: NpcResidentialSceneRecord;
  compound: ResidentialCompoundDefinition;
}>;

/**
 * Resolve persisted residence records against the current authored neighbourhood.
 * A match requires the exact district, scene slug, obstacle ID and canonical compound ID.
 * Records for another scene, removed obstacles, or ambiguous obstacle IDs remain unmounted.
 */
export function matchNpcResidentialSceneRecordsToArea(
  records: readonly NpcResidentialSceneRecord[],
  area: NeighborhoodArea,
): readonly NpcResidentialSceneMatch[] {
  if (!area.districtId || !area.slug.trim()) return [];
  const compounds = residentialCompoundsForArea(area);
  const compoundsById = new Map(compounds.map((compound) => [compound.id, compound]));
  const seen = new Set<string>();
  return records.flatMap((record) => {
    if (
      record.districtId !== area.districtId ||
      record.sceneSlug !== area.slug ||
      seen.has(record.compoundId)
    ) return [];
    const compound = compoundsById.get(record.compoundId);
    if (
      !compound ||
      compound.obstacleId !== record.obstacleId ||
      compound.sceneSlug !== record.sceneSlug ||
      compound.districtId !== record.districtId
    ) return [];
    seen.add(record.compoundId);
    return [{ record, compound }];
  });
}
