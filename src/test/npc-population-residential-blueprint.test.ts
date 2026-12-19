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

describe("NPC residential interior blueprint", () => {
  it("uses the least-cost supported catalogue layout with valid bed and seat slots", () => {
    const blueprint = resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
    });
    expect(blueprint).not.toBeNull();
    expect(blueprint?.id).toBe(`npc-residence:${residence.compoundId}`);
    expect(blueprint?.houseType.id).toBe("single-room");
    expect(blueprint?.slots.some((slot) => slot.slot_type === "bed")).toBe(true);
    expect(blueprint?.slots.some((slot) => slot.slot_type === "seat")).toBe(true);
  });

  it("does not create a room for a different NPC, district, or missing assignment", () => {
    expect(resolveNpcResidentialInteriorBlueprint(agent)).toBeNull();
    expect(resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: { ...residence, npcId: "another-npc" },
    })).toBeNull();
    expect(resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: { ...residence, districtId: "not-the-home-district" },
    })).toBeNull();
  });

  it("does not apply a purchased house type to an unlinked compound footprint", () => {
    expect(resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
      ownedHome: {
        propertyId: "purchased-property",
        houseTypeId: "duplex",
        districtId: residence.districtId,
        purchasePrice: 100000,
        purchasedAtMinute: 10,
        residenceMapping: null,
      },
    })).toBeNull();
  });

  it("uses an owned house type only when listing metadata maps it to the assigned compound", () => {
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
    const blueprint = resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
      ownedHome,
    });
    expect(blueprint?.houseType.id).toBe("duplex");
    expect(blueprint?.id).toContain(ownedHome.propertyId);
    expect(resolveNpcResidentialInteriorBlueprint({
      ...agent,
      residentialHome: residence,
      ownedHome: {
        ...ownedHome,
        residenceMapping: { ...ownedHome.residenceMapping, compoundId: "another-compound" },
      },
    })).toBeNull();
  });
});
