import { describe, expect, it } from "vitest";
import {
  canWalkAtFireHq,
  FIRE_RESCUE_HQ_SLUG,
  fireHq,
  fireHqBays,
  fireHqPlanters,
  fireHqRoute,
  fireHqStops,
  fireHqTransition,
  fireHqWorldPoint,
  type FireHqArea,
} from "@/game/fire-rescue-hq";
import type { WalkPoint } from "@/game/grid-walk-path";
import { getLocationVenueDesign } from "@/lib/location-venue-designs";
import { resolveVenueScene } from "@/lib/venue-scene-resolver";

describe("Fire and Rescue HQ", () => {
  it("mounts the dedicated compound at the existing station destination", () => {
    const station = getLocationVenueDesign(FIRE_RESCUE_HQ_SLUG, "Fire and Rescue Station");
    const hall = getLocationVenueDesign("civic-court", "Osun High Court");
    expect(resolveVenueScene(FIRE_RESCUE_HQ_SLUG, station, "saved-location")).toBe("fireRescueHq");
    expect(resolveVenueScene("civic-court", hall, "civic-location")).toBe("osunHighCourt");
    for (const stop of fireHqStops.ground) {
      expect(station.fixtures.some((fixture) => fixture.id === stop.id)).toBe(true);
    }
  });

  it.each<[FireHqArea, WalkPoint]>([
    ["forecourt", fireHq.spawn],
    ["ground", fireHq.insideDoor],
    ["upper", fireHq.stairLanding],
  ])("routes from arrival to every visitor stop in the %s", (area, arrival) => {
    for (const stop of fireHqStops[area]) {
      const path = fireHqRoute(area, arrival, stop.approach);
      expect(path, stop.id).not.toBeNull();
      expect(
        path?.every((point) => canWalkAtFireHq(area, point)),
        stop.id,
      ).toBe(true);
    }
  });

  it("provides reversible entrance and stair journeys with safe arrival positions", () => {
    const entering = fireHqTransition("forecourt", "entrance")!;
    const leaving = fireHqTransition("ground", "entrance")!;
    const upstairs = fireHqTransition("ground", "stairs")!;
    const downstairs = fireHqTransition("upper", "stairs")!;

    expect(fireHqRoute("forecourt", fireHq.spawn, entering.approach)).not.toBeNull();
    expect(fireHqRoute("ground", leaving.approach, upstairs.approach)).not.toBeNull();
    expect(entering.path.at(-1)).toEqual(fireHqWorldPoint("ground", leaving.approach));
    expect(leaving.path.at(-1)).toEqual(fireHqWorldPoint("forecourt", entering.approach));
    expect(upstairs.path.at(-1)).toEqual(fireHqWorldPoint("upper", downstairs.approach));
    expect(downstairs.path.at(-1)).toEqual(fireHqWorldPoint("ground", upstairs.approach));
    expect(upstairs.path.slice(0, -1)).toEqual(downstairs.path.slice(0, -1).reverse());
    expect(upstairs.path.every((point, i, path) => !i || point[1] >= path[i - 1]![1])).toBe(true);
    expect(fireHqTransition("forecourt", "stairs")).toBeNull();
    expect(fireHqTransition("upper", "entrance")).toBeNull();
  });

  it("blocks cutting across the apron obstacles, equipment bays and restricted rooms", () => {
    expect(fireHqBays).toHaveLength(4);
    for (const { x, z } of fireHqPlanters) {
      expect(fireHqRoute("forecourt", fireHq.spawn, [x, z])).toBeNull();
    }
    for (const { x, z } of [...fireHqBays, fireHq.watchroom, fireHq.stairOpening]) {
      expect(fireHqRoute("ground", fireHq.insideDoor, [x, z])).toBeNull();
    }
    for (const { x, z } of [fireHq.crewRoom, fireHq.stairOpening]) {
      expect(fireHqRoute("upper", fireHq.stairLanding, [x, z])).toBeNull();
    }
  });
});
