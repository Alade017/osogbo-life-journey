import { getShowroomModels } from "@/data/showroom-models";

/**
 * A vehicle record supplied by an authoritative ownership source.
 *
 * Do not construct these records from NPC routines, random traffic, or local
 * simulation state. The server must confirm ownership before a vehicle can spawn.
 */
export type NpcVehicleOwnershipRecord = {
  id: string;
  npcId: string;
  modelId: string;
};

export type AuthoritativeNpcVehicleOwnership = {
  authority: "server";
  records: readonly NpcVehicleOwnershipRecord[];
};

const PRIME_RIDE_MODEL_IDS = new Set(
  getShowroomModels("car-dealership").map((model) => model.id),
);

/**
 * Returns only PrimeRide vehicles owned by currently known NPCs.
 *
 * Commercial and service fleets are intentionally excluded: they use their
 * own asset registries and NPC operating rules. A missing ownership snapshot
 * produces no vehicles, never decorative or fallback cars.
 */
export function npcOwnedVehicleSpawnRecords(
  snapshot: AuthoritativeNpcVehicleOwnership | null | undefined,
  knownNpcIds: ReadonlySet<string>,
): NpcVehicleOwnershipRecord[] {
  if (!snapshot || snapshot.authority !== "server") return [];

  const seenRecordIds = new Set<string>();

  return snapshot.records.filter((record) => {
    if (
      !record.id.trim() ||
      !record.npcId.trim() ||
      !record.modelId.trim() ||
      !knownNpcIds.has(record.npcId) ||
      !PRIME_RIDE_MODEL_IDS.has(record.modelId) ||
      seenRecordIds.has(record.id)
    ) {
      return false;
    }

    seenRecordIds.add(record.id);
    return true;
  });
}
