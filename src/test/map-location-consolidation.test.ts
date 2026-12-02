import { describe, expect, it } from "vitest";
import town from "@/data/osogbo-town.json";
import { townAnchorForSlug } from "@/game/town-neighborhood";
import { isIndependentMapDestination, resolveMapDestination } from "@/components/map/map-location-consolidation";

describe("Fuel & Go map consolidation", () => {
  it.each(["olaiya-fuel-pumps", "olaiya-mini-mart"])("retains %s as an internal facility", (id) => {
    expect(town.landmarks.some(place => place.id === id)).toBe(true);
    expect(isIndependentMapDestination(id)).toBe(false);
    expect(resolveMapDestination(id)).toBe("fuel-and-go");
  });
  it("keeps the parent and unrelated businesses visible", () => {
    for (const id of ["fuel-and-go", "olaiya-vulcanizer", "meridian-bank"]) {
      expect(isIndependentMapDestination(id)).toBe(true);
      expect(resolveMapDestination(id)).toBe(id);
    }
    expect(town.landmarks.some(place => place.id === "fuel-and-go")).toBe(true);
  });
});

describe("Meridian Bank map consolidation", () => {
  it.each(["olaiya-atm", "olaiya-bank-lobby"])("retains %s as an internal facility", (id) => {
    expect(town.landmarks.some(place => place.id === id)).toBe(true);
    expect(isIndependentMapDestination(id)).toBe(false);
    expect(resolveMapDestination(id)).toBe("meridian-bank");
  });
  it("keeps Meridian and Cedar as independent bank destinations", () => {
    for (const id of ["meridian-bank", "cedar-bank"]) {
      expect(town.landmarks.some(place => place.id === id)).toBe(true);
      expect(isIndependentMapDestination(id)).toBe(true);
      expect(resolveMapDestination(id)).toBe(id);
    }
  });
});

describe("Adire production map consolidation", () => {
  it("keeps the original crafting station IDs while showing a single centre", () => {
    expect(town.landmarks.find(place => place.id === "olaiya-adire-vats")?.label).toBe("Adire Production Centre");
    expect(town.landmarks.some(place => place.id === "olaiya-adire-racks")).toBe(true);
    expect(isIndependentMapDestination("olaiya-adire-vats")).toBe(true);
    expect(isIndependentMapDestination("olaiya-adire-racks")).toBe(false);
    expect(resolveMapDestination("olaiya-adire-racks")).toBe("olaiya-adire-vats");
    expect(isIndependentMapDestination("olaiya-accessory")).toBe(true);
  });
});

describe("Olaiya district entrance", () => {
  it("retains the existing City Centre neighbourhood anchor and travel identity", () => {
    const entrance = town.landmarks.find(place => place.id === "olaiya-central");
    expect(entrance?.label).toBe("Olaiya District Entrance");
    expect(entrance?.locationSlug).toBe("city-centre");
    expect(townAnchorForSlug("city-centre")?.id).toBe("olaiya-central");
    expect(isIndependentMapDestination("olaiya-central")).toBe(true);
  });
});

describe("Market stall map consolidation", () => {
  it("retains the old stall identity and resolves its city marker to Oja-Oba", () => {
    expect(town.landmarks.some(place => place.id === "olaiya-market-stalls")).toBe(true);
    expect(isIndependentMapDestination("olaiya-market-stalls")).toBe(false);
    expect(resolveMapDestination("olaiya-market-stalls")).toBe("oja-oba-market");
    for (const id of ["oja-oba-market", "town-market", "fish-market", "olaiya-accessory"]) {
      expect(town.landmarks.some(place => place.id === id)).toBe(true);
      expect(isIndependentMapDestination(id)).toBe(true);
    }
  });
});
