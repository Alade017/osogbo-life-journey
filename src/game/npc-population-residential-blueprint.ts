import type { PopulationAgent } from "./npc-population-runtime";
import type { NpcResidentialSceneRecord } from "./npc-population-residential-data";
import { HOUSING, type HouseType } from "./housing/eligibility";
import { HOUSE_ROOM_SIZE } from "@/components/game/housing/house-room-contract";
import type { HouseSlot } from "@/components/game/housing/HouseRoomScene";

/** Catalogue-backed room data for an assigned NPC compound.
 * This is a layout descriptor only: it does not create furniture placements,
 * grant door access, or register a rest station.
 */
export type NpcResidentialInteriorBlueprint = Readonly<{
  id: string;
  compoundId: string;
  sceneSlug: string;
  districtId: string;
  houseType: HouseType;
  slots: readonly HouseSlot[];
  walkableArea: NonNullable<HouseType["walkable_area"]>;
  roomSize: readonly [number, number];
}>;

function validWalkableArea(
  area: HouseType["walkable_area"],
): area is NonNullable<HouseType["walkable_area"]> {
  return !!area &&
    [area.x, area.y, area.min_x, area.max_x, area.min_y, area.max_y].every(Number.isFinite) &&
    area.min_x >= 0 && area.min_y >= 0 &&
    area.max_x <= 100 && area.max_y <= 100 &&
    area.min_x < area.max_x && area.min_y < area.max_y &&
    area.x >= area.min_x && area.x <= area.max_x &&
    area.y >= area.min_y && area.y <= area.max_y;
}

function hasResidentialFixtures(house: HouseType): boolean {
  const slots = house.home_slots ?? [];
  return slots.some((slot) => slot.slot_type === "bed") &&
    slots.some((slot) => slot.slot_type === "seat") &&
    slots.every((slot) =>
      !!slot.id.trim() && !!slot.slot_type.trim() &&
      [slot.x, slot.y, slot.z ?? 0].every(Number.isFinite) &&
      slot.x >= 0 && slot.x <= 100 && slot.y >= 0 && slot.y <= 100
    );
}

/** Resolve only against a validated scene record. Catalogue defaults are not
 * residence assignments: the record must authorize this NPC and identify the
 * exact compound and house type before an interior can be prepared.
 */
export function resolveNpcResidentialInteriorBlueprint(
  agent: PopulationAgent,
  record: Pick<NpcResidentialSceneRecord,
    "compoundId" | "sceneSlug" | "districtId" | "houseTypeId" | "propertyId" | "authorizedNpcIds"
  > | null,
): NpcResidentialInteriorBlueprint | null {
  const residence = agent.residentialHome;
  if (
    agent.identity.source !== "generated" ||
    !residence ||
    !record ||
    residence.npcId !== agent.identity.id ||
    residence.districtId !== agent.identity.homeDistrictId ||
    !residence.compoundId.trim() ||
    !residence.sceneSlug.trim() ||
    record.compoundId !== residence.compoundId ||
    record.sceneSlug !== residence.sceneSlug ||
    record.districtId !== residence.districtId ||
    !record.authorizedNpcIds.includes(agent.identity.id)
  ) return null;

  const ownedHome = agent.ownedHome;
  if (ownedHome && (
    !ownedHome.residenceMapping ||
    ownedHome.districtId !== residence.districtId ||
    ownedHome.residenceMapping.districtId !== residence.districtId ||
    ownedHome.residenceMapping.compoundId !== residence.compoundId ||
    ownedHome.residenceMapping.sceneSlug !== residence.sceneSlug ||
    record.propertyId !== ownedHome.propertyId ||
    record.houseTypeId !== ownedHome.houseTypeId
  )) return null;
  if (!ownedHome && record.propertyId !== null) return null;

  const house = HOUSING.find((candidate) => candidate.id === record.houseTypeId);
  if (
    !house?.home_slots ||
    !house.walkable_area ||
    !validWalkableArea(house.walkable_area) ||
    !hasResidentialFixtures(house)
  ) return null;
  const roomSize = HOUSE_ROOM_SIZE[house.id];
  if (!roomSize || roomSize.some((dimension) => !Number.isFinite(dimension) || dimension <= 0))
    return null;

  return {
    id: `npc-residence:${residence.compoundId}${ownedHome ? `:${ownedHome.propertyId}` : ""}`,
    compoundId: residence.compoundId,
    sceneSlug: residence.sceneSlug,
    districtId: residence.districtId,
    houseType: house,
    slots: house.home_slots,
    walkableArea: house.walkable_area,
    roomSize,
  };
}
