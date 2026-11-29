import { describe, expect, it } from "vitest";
import { CLUB, clubFixtures, clubPoint, clubRoute, clubStairPath } from "@/game/lantern-club-lot";

describe("Lantern Club routes", () => {
  it("connects the entrance, dance floor, bar, and staircase", () => {
    expect(clubRoute(CLUB.spawn, CLUB.porch, "forecourt")).not.toBeNull();
    expect(clubRoute(CLUB.entry, CLUB.dance, "club")).not.toBeNull();
    expect(clubRoute(CLUB.dance, CLUB.stairFoot, "club")).not.toBeNull();
    expect(clubRoute(CLUB.dance, [-8.5, 0], "club")).toBeNull();
    for (const item of clubFixtures.club) {
      expect(clubRoute(CLUB.entry, item.approach, "club")?.at(-1), item.label).toEqual(
        item.approach,
      );
      expect(clubRoute(item.approach, CLUB.entry, "club")).not.toBeNull();
    }
  });
  it("connects both wings of the mezzanine and keeps the player away from the open edge", () => {
    expect(clubStairPath[0]).toEqual(clubPoint(CLUB.stairFoot, "club"));
    expect(clubStairPath.at(-1)).toEqual(clubPoint(CLUB.stairTop, "mezzanine"));
    for (const item of clubFixtures.mezzanine) {
      expect(clubRoute(CLUB.stairTop, item.approach, "mezzanine")?.at(-1)).toEqual(item.approach);
      expect(clubRoute(item.approach, CLUB.stairTop, "mezzanine")).not.toBeNull();
    }
    expect(clubRoute(CLUB.stairTop, CLUB.dance, "mezzanine")).toBeNull();
  });
});
