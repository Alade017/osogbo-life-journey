import { describe, expect, it } from "vitest";
import {
  CINEMA,
  cinemaDoors,
  cinemaRoute,
  cinemaRows,
  cinemaStations,
  cinemaWorldPoint,
  seatApproach,
  seatX,
} from "@/game/cinema-star-lot";

describe("Cinema Star walking routes", () => {
  it("connects the forecourt to both doors and the lobby destinations", () => {
    const [porch, lobby] = cinemaDoors.entrance.approaches;
    const [hall, theatre] = cinemaDoors.screening.approaches;
    expect(cinemaRoute(CINEMA.spawn, porch, "forecourt")).not.toBeNull();
    expect(cinemaRoute(lobby, hall, "lobby")).not.toBeNull();
    expect(cinemaRoute(theatre, [0, -16.5], "auditorium")).toBeNull();
    for (const station of cinemaStations.lobby) {
      expect(cinemaRoute(lobby, station.approach, "lobby")?.at(-1), station.label).toEqual(
        station.approach,
      );
    }
  });

  it("connects each seating approach and keeps walking out of the chairs", () => {
    const [, entry] = cinemaDoors.screening.approaches;
    for (const row of cinemaRows) {
      const approach = seatApproach(row);
      expect(cinemaRoute(entry, approach, "auditorium")?.at(-1)).toEqual(approach);
      expect(cinemaRoute(approach, entry, "auditorium")).not.toBeNull();
      expect(cinemaRoute(entry, [seatX, row.z], "auditorium")).toBeNull();
      expect(cinemaWorldPoint(approach, "auditorium")[1]).toBeCloseTo(row.height + 0.025);
    }
  });
});
