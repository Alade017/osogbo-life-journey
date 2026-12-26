import { describe, expect, it } from "vitest";
import {
  ALWAYS_OPEN,
  STANDARD_WINDOW,
  closedVenueSlugs,
  tradingWindowFromRow,
  venueIsOpen,
} from "@/game/venue-trading-hours";

describe("venue trading windows from location rows", () => {
  it("opens and closes on the stored hours", () => {
    const osunMall = tradingWindowFromRow({ opening_hour: 7, closing_hour: 22 });
    expect(venueIsOpen(osunMall, 6)).toBe(false);
    expect(venueIsOpen(osunMall, 7)).toBe(true);
    expect(venueIsOpen(osunMall, 21)).toBe(true);
    expect(venueIsOpen(osunMall, 22)).toBe(false);
  });

  it("runs past midnight for Lantern Club, 18:00 to 03:00", () => {
    const club = tradingWindowFromRow({ opening_hour: 18, closing_hour: 27 });
    expect(venueIsOpen(club, 17)).toBe(false);
    expect(venueIsOpen(club, 18)).toBe(true);
    expect(venueIsOpen(club, 23)).toBe(true);
    expect(venueIsOpen(club, 0)).toBe(true);
    expect(venueIsOpen(club, 2)).toBe(true);
    expect(venueIsOpen(club, 3)).toBe(false);
    expect(venueIsOpen(club, 12)).toBe(false);
  });

  it("keeps midnight-closing shops and 24/7 places open at every hour", () => {
    const shop = tradingWindowFromRow({ opening_hour: 7, closing_hour: 24 });
    expect(venueIsOpen(shop, 6)).toBe(false);
    expect(venueIsOpen(shop, 23)).toBe(true);
    const transit = tradingWindowFromRow({ opening_hour: 0, closing_hour: 24 });
    expect(venueIsOpen(transit, 3)).toBe(true);
    expect(venueIsOpen(ALWAYS_OPEN, 13)).toBe(true);
  });

  it("uses the null-hours row as always open and a missing row as the standard day", () => {
    expect(tradingWindowFromRow({ opening_hour: null, closing_hour: null })).toEqual(ALWAYS_OPEN);
    expect(tradingWindowFromRow(null)).toEqual(STANDARD_WINDOW);
    expect(venueIsOpen(STANDARD_WINDOW, 19)).toBe(true);
    expect(venueIsOpen(STANDARD_WINDOW, 20)).toBe(false);
  });

  it("lists closed slugs for the NPC simulation from each place's own window", () => {
    const windows = new Map([
      ["osun-mall", tradingWindowFromRow({ opening_hour: 7, closing_hour: 22 })],
      ["lantern-club", tradingWindowFromRow({ opening_hour: 18, closing_hour: 27 })],
    ]);
    const closed = closedVenueSlugs(
      ["osun-mall", "lantern-club", "some-office"],
      23,
      (slug) => windows.get(slug) ?? STANDARD_WINDOW,
    );
    expect([...closed].sort()).toEqual(["osun-mall", "some-office"]);
  });
});
