import { describe, expect, it } from "vitest";
import { closedVenueSlugs, venueIsOpen, venueTradingWindow } from "@/game/venue-trading-hours";

describe("venue trading hours", () => {
  it("keeps essential food, mall and fuel venues open until 10 PM", () => {
    for (const slug of ["osun-mall", "riverside-food-court", "olaiya-buka", "fuel-and-go"]) {
      expect(venueTradingWindow(slug)).toEqual({ openHour: 7, closeHour: 22 });
      expect(venueIsOpen(slug, 21)).toBe(true);
      expect(venueIsOpen(slug, 22)).toBe(false);
    }
  });

  it("closes markets at 7 PM and other places at 8 PM", () => {
    expect(venueIsOpen("fish-market", 18)).toBe(true);
    expect(venueIsOpen("fish-market", 19)).toBe(false);
    expect(venueIsOpen("some-office", 19)).toBe(true);
    expect(venueIsOpen("some-office", 20)).toBe(false);
  });

  it("refuses entry before opening", () => {
    expect(venueIsOpen("osun-mall", 6)).toBe(false);
    expect(venueIsOpen("osun-mall", 7)).toBe(true);
  });

  it("reports only the venues closed at this hour", () => {
    const closed = closedVenueSlugs(["osun-mall", "fish-market", "some-office"], 20);
    expect([...closed].sort()).toEqual(["fish-market", "some-office"]);
  });
});
