import housing from "@/data/housing.json";
import type { PopulationDestination } from "./npc-population-movement";
import type { ResidentialRestStation } from "./npc-population-residential-rest";
import { NPC_PURCHASABLE_HOUSE_TYPES } from "./npc-population-housing";
import type { HousePlacement, HouseSlot } from "@/components/game/housing/HouseRoomScene";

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
const ALLOWED_HOME_TYPES = new Set<string>([...NPC_PURCHASABLE_HOUSE_TYPES, "shared-room"]);

export type NpcResidentialFixture = Readonly<{
  id: string;
  slotId: string;
  kind: "bed" | "seat";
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
  if (!definition || !Array.isArray(definition.home_slots)) return null;

  const slots: HouseSlot[] = [];
  const placements: HousePlacement[] = [];
  const fixtures: NpcResidentialFixture[] = [];
  const seen = new Set<string>();

  for (const authored of definition.home_slots) {
    if (!authored || typeof authored.id !== "string" || !authored.id.trim() ||
        !Number.isFinite(authored.x) || !Number.isFinite(authored.y) ||
        (authored.z !== undefined && !Number.isFinite(authored.z)) || seen.has(authored.id)) continue;
    seen.add(authored.id);
    const slot: HouseSlot = {
      id: authored.id,
      slot_type: authored.slot_type,
      x: authored.x,
      y: authored.y,
      ...(authored.z === undefined ? {} : { z: authored.z }),
    };
    slots.push(slot);

    if (authored.slot_type !== "bed" && authored.slot_type !== "seat") continue;
    const kind = authored.slot_type;
    const itemId = kind === "bed" ? "starter-bed" : "starter-seat";
    const id = `npc-residence:${residenceId}:fixture:${authored.id}`;
    placements.push({
      id,
      item_id: itemId,
      slot: authored.id,
      art_key: itemId,
      category: "furniture",
      slot_type: kind,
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
  const uniqueAuthorized = [...new Set(authorizedNpcIds.filter((id) => typeof id === "string" && id.trim()))];
  if (!fixture || scene.kind !== "district" || scene.districtId !== layout.districtId ||
      uniqueAuthorized.length === 0 || uniqueAuthorized.length !== authorizedNpcIds.length ||
      !geometry.approach.every(Number.isFinite) || !geometry.anchor.every(Number.isFinite) ||
      !Number.isFinite(geometry.facing)) return null;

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
