import { describe, expect, it } from "vitest";
import { NPC_POPULATION } from "@/game/npc-population";
import { initialNpcBudget, npcEssentialReserve } from "@/game/npc-population-economy";
import {
  isNpcHouseOfferAffordable,
  parseNpcHouseOffers,
  purchaseNpcHouse,
  type NpcHouseOffer,
} from "@/game/npc-population-housing";

const npc = NPC_POPULATION.find((item) => item.source === "generated" && item.homeDistrictId)!;
const budget = initialNpcBudget(npc)!;
const offer: NpcHouseOffer = {
  propertyId: "listing-1",
  houseTypeId: "bungalow",
  districtId: npc.homeDistrictId!,
  purchasePrice: 100_000,
  active: true,
  residenceMapping: {
    compoundId: `${npc.homeDistrictId}:district-scene:compound-a`,
    obstacleId: "compound-a",
    sceneSlug: "district-scene",
    districtId: npc.homeDistrictId!,
  },
};

describe("NPC residential ownership", () => {
  it("parses only active district listings that map to the shared house catalogue", () => {
    const parsed = parseNpcHouseOffers([
      { id: "a", house_type_id: "bungalow", purchase_price: 100_000, location_id: "location-a", metadata: {
        home_district: "legacy-olaiya",
        residential_compound: {
          compound_id: "olaiya:neighborhood-a:compound-1",
          obstacle_id: "compound-1",
          scene_slug: "neighborhood-a",
          district_id: "olaiya",
        },
      } },
      { id: "b", house_type_id: "shared-room", purchase_price: 10_000, metadata: {} },
      { id: "c", house_type_id: "missing-type", purchase_price: 10_000, metadata: { home_district: "oja-oba" } },
      { id: "d", house_type_id: "bungalow", purchase_price: null, metadata: { home_district: "oja-oba" } },
      { id: "e", house_type_id: "bungalow", purchase_price: 10_000, metadata: { home_district: "unknown-district" } },
      { id: "f", house_type_id: "bungalow", purchase_price: 10_000, metadata: {
        home_district: "oja-oba",
        residential_compound: {
          compound_id: "olaiya:neighborhood-a:compound-1",
          obstacle_id: "compound-1",
          scene_slug: "neighborhood-a",
          district_id: "olaiya",
        },
      } },
      { id: "g", house_type_id: "bungalow", purchase_price: 10_000, location_id: "unmapped-location", metadata: {
        home_district: "oja-oba",
      } },
    ], new Map([["location-a", "olaiya"]]));
    expect(parsed).toEqual([
      {
        propertyId: "a",
        houseTypeId: "bungalow",
        districtId: "olaiya",
        purchasePrice: 100_000,
        active: true,
        residenceMapping: {
          compoundId: "olaiya:neighborhood-a:compound-1",
          obstacleId: "compound-1",
          sceneSlug: "neighborhood-a",
          districtId: "olaiya",
        },
      },
      {
        propertyId: "f",
        houseTypeId: "bungalow",
        districtId: "oja-oba",
        purchasePrice: 10_000,
        active: true,
        residenceMapping: null,
      },
    ]);
  });


  it("uses active listings and the shared house catalogue rather than a second house list", () => {
    expect(isNpcHouseOfferAffordable(budget, offer)).toBe(false);
    expect(isNpcHouseOfferAffordable({ ...budget, cash: 100_000 + npcEssentialReserve() }, offer)).toBe(true);
    expect(isNpcHouseOfferAffordable(
      { ...budget, cash: 100_000 + npcEssentialReserve() },
      { ...offer, residenceMapping: null },
    )).toBe(false);
    expect(isNpcHouseOfferAffordable(budget, { ...offer, active: false })).toBe(false);
    expect(isNpcHouseOfferAffordable(budget, { ...offer, houseTypeId: "unknown" })).toBe(false);
  });

  it("rejects an unmapped home before charging the NPC", () => {
    const funded = { ...budget, cash: 70_000, savings: 50_000 };
    const result = purchaseNpcHouse(
      npc, funded, null, { ...offer, residenceMapping: null },
      { id: "unmapped-home", minute: 600 },
    );
    expect(result.accepted).toBe(false);
    expect(result.budget).toBe(funded);
    expect(result.home).toBeNull();
  });

  it("purchases an affordable mapped home locally while preserving essential cash", () => {
    const funded = { ...budget, cash: 70_000, savings: 50_000 };
    const result = purchaseNpcHouse(npc, funded, null, offer, { id: "home-buy-1", minute: 600 });
    expect(result.accepted).toBe(true);
    expect(result.home).toMatchObject({
      propertyId: offer.propertyId,
      houseTypeId: offer.houseTypeId,
      residenceMapping: offer.residenceMapping,
    });
    expect(result.budget.cash).toBeGreaterThanOrEqual(npcEssentialReserve());
    expect(result.budget.cash + result.budget.savings).toBe(
      funded.cash + funded.savings - offer.purchasePrice,
    );
  });

  it("allows progression to a larger house but never sells or downgrades a home", () => {
    const current = {
      propertyId: "starter-home",
      houseTypeId: "studio-flat",
      districtId: npc.homeDistrictId!,
      purchasePrice: 50_000,
      purchasedAtMinute: 100,
    };
    expect(isNpcHouseOfferAffordable(
      { ...budget, cash: 200_000 }, { ...offer, purchasePrice: 120_000 }, current,
    )).toBe(true);
    expect(isNpcHouseOfferAffordable(
      { ...budget, cash: 200_000 }, { ...offer, houseTypeId: "single-room", purchasePrice: 120_000 }, current,
    )).toBe(false);
    const purchase = purchaseNpcHouse(
      npc, { ...budget, cash: 200_000 }, current,
      { ...offer, purchasePrice: 120_000 }, { id: "upgrade-1", minute: 700 },
    );
    expect(purchase.accepted).toBe(true);
    expect(purchase.home?.propertyId).toBe("listing-1");
    expect(purchase.home?.propertyId).not.toBe(current.propertyId);
  });

  it("rejects a duplicate transaction and does not mutate the previous state", () => {
    const funded = { ...budget, cash: 200_000 };
    const first = purchaseNpcHouse(npc, funded, null, offer, { id: "same-id", minute: 600 });
    expect(first.accepted).toBe(true);
    const duplicate = purchaseNpcHouse(
      npc, first.budget, first.home, { ...offer, propertyId: "listing-2", purchasePrice: 150_000 },
      { id: "same-id", minute: 600 },
    );
    expect(duplicate.accepted).toBe(false);
    expect(duplicate.budget).toBe(first.budget);
    expect(duplicate.home).toBe(first.home);
  });

  it("rejects a purchase outside the NPC's assigned home district", () => {
    const otherDistrict = NPC_POPULATION.find(
      (item) => item.source === "generated" && item.homeDistrictId !== npc.homeDistrictId,
    )!.homeDistrictId!;
    const result = purchaseNpcHouse(
      npc, { ...budget, cash: 200_000 }, null,
      { ...offer, districtId: otherDistrict }, { id: "wrong-district", minute: 600 },
    );
    expect(result.accepted).toBe(false);
  });
});
