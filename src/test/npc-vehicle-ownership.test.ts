import { describe, expect, it } from "vitest";
import { getShowroomModels } from "@/data/showroom-models";
import { COMMERCIAL_VEHICLE_ASSETS, SERVICE_VEHICLE_ASSETS } from "@/data/vehicle-assets";
import { npcOwnedVehicleSpawnRecords } from "@/lib/npc-vehicle-ownership";

describe("NPC-owned PrimeRide vehicle spawn contract", () => {
  const npcIds = new Set(["npc-adeola", "npc-tunde"]);
  const modelId = getShowroomModels("car-dealership")[0]!.id;

  it("does not spawn vehicles without an authoritative ownership snapshot", () => {
    expect(npcOwnedVehicleSpawnRecords(null, npcIds)).toEqual([]);
  });

  it("accepts only PrimeRide ownership records for currently known NPCs", () => {
    const records = npcOwnedVehicleSpawnRecords(
      {
        authority: "server",
        records: [
          { id: "owned-1", npcId: "npc-adeola", modelId },
          { id: "commercial-1", npcId: "npc-adeola", modelId: "korope" },
          { id: "unknown-npc", npcId: "npc-not-loaded", modelId },
          { id: "empty-id", npcId: "npc-tunde", modelId: " " },
        ],
      },
      npcIds,
    );

    expect(records).toEqual([{ id: "owned-1", npcId: "npc-adeola", modelId }]);
  });

  it("does not treat commercial or service fleet asset IDs as PrimeRide ownership", () => {
    const fleetIds = [
      ...Object.keys(COMMERCIAL_VEHICLE_ASSETS),
      ...Object.keys(SERVICE_VEHICLE_ASSETS),
    ];

    const records = npcOwnedVehicleSpawnRecords(
      {
        authority: "server",
        records: fleetIds.map((fleetId, index) => ({
          id: `fleet-${index}`,
          npcId: "npc-adeola",
          modelId: fleetId,
        })),
      },
      npcIds,
    );

    expect(records).toEqual([]);
  });

  it("ignores duplicate ownership record IDs", () => {
    const records = npcOwnedVehicleSpawnRecords(
      {
        authority: "server",
        records: [
          { id: "same-record", npcId: "npc-adeola", modelId },
          { id: "same-record", npcId: "npc-tunde", modelId },
        ],
      },
      npcIds,
    );

    expect(records).toEqual([{ id: "same-record", npcId: "npc-adeola", modelId }]);
  });
});
