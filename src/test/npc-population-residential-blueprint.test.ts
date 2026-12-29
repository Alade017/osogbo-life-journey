import { describe, expect, it } from "vitest";
import { createPopulationRuntime } from "@/game/npc-population-runtime";
import { resolveNpcResidentialInteriorBlueprint } from "@/game/npc-population-residential-blueprint";

const runtime = createPopulationRuntime("player", { day: 1, hour: 8, minute: 0 });
const agent = runtime.agents.find((item) => item.identity.source === "generated")!;
const residence = {
  npcId: agent.identity.id,
  compoundId: "olaiya:neighborhood-a:compound-1",
  sceneSlug: "neighborhood-a",
  districtId: agent.identity.homeDistrictId!,
  approach: { x: 1, y: 1 },
} as const;
const sceneRecord = {
  compoundId: residence.compoundId,
  sceneSlug: residence.sceneSlug,
  districtId: residence.districtId,
  houseTypeId: "single-room",
  propertyId: null,
  authorizedNpcIds: [agent.identity.id],
} as const;

describe("NPC residential interior blueprint", () => {
  it("uses the validated scene record's house type and authorized occupant", () => {
    const blueprint = resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
    }, sceneRecord);
    expect(blueprint).not.toBeNull();
    expect(blueprint?.id).toBe(`npc-residence:${residence.compoundId}`);
    expect(blueprint?.houseType.id).toBe("single-room");
    expect(blueprint?.slots.some((slot) => slot.slot_type === "bed")).toBe(true);
    expect(blueprint?.slots.some((slot) => slot.slot_type === "seat")).toBe(true);
  });

  it("rejects missing, mismatched, or unauthorized scene records", () => {
    expect(resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
    }, null)).toBeNull();
    expect(resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
    }, { ...sceneRecord, compoundId: "another-compound" })).toBeNull();
    expect(resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
    }, { ...sceneRecord, authorizedNpcIds: ["another-npc"] })).toBeNull();
    expect(resolveNpcResidentialInteriorBlueprint(agent, sceneRecord)).toBeNull();
  });

  it("does not apply a purchased house type without an exact property and compound match", () => {
    const ownedHome = {
      propertyId: "mapped-property",
      houseTypeId: "duplex",
      districtId: residence.districtId,
      purchasePrice: 250000,
      purchasedAtMinute: 20,
      residenceMapping: {
        compoundId: residence.compoundId,
        obstacleId: "compound-1",
        sceneSlug: residence.sceneSlug,
        districtId: residence.districtId,
      },
    } as const;
    const ownedRecord = {
      ...sceneRecord,
      houseTypeId: "duplex",
      propertyId: "mapped-property",
    };
    const blueprint = resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
      ownedHome,
    }, ownedRecord);
    expect(blueprint?.houseType.id).toBe("duplex");
    expect(blueprint?.id).toContain(ownedHome.propertyId);
    expect(resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
      ownedHome,
    }, { ...ownedRecord, propertyId: "another-property" })).toBeNull();
    expect(resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
      ownedHome,
    }, { ...ownedRecord, houseTypeId: "bungalow" })).toBeNull();
  });

  it("rejects an owned home whose mapping points to another compound", () => {
    const ownedHome = {
      propertyId: "mapped-property",
      houseTypeId: "duplex",
      districtId: residence.districtId,
      purchasePrice: 250000,
      purchasedAtMinute: 20,
      residenceMapping: {
        compoundId: "another-compound",
        obstacleId: "compound-1",
        sceneSlug: residence.sceneSlug,
        districtId: residence.districtId,
      },
    } as const;
    expect(resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
      ownedHome,
    }, { ...sceneRecord, houseTypeId: "duplex", propertyId: "mapped-property" })).toBeNull();
  });
});
