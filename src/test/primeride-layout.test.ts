import { describe, expect, it } from "vitest";
import { getShowroomModels } from "@/data/showroom-models";
import {
  createPrimeRideLayout,
  primeRideForecourt,
  primeRideSpaces,
  primeRideGroundObstacles,
  primeRideUpperFloor,
} from "@/game/primeride-layout";
import { showroomNavigation } from "@/game/showroom-navigation";

const models = getShowroomModels("car-dealership");
const layout = createPrimeRideLayout(models.length);
const spaces = primeRideSpaces(layout);

describe("PrimeRide flagship layout", () => {
  it("routes between the car park, entrance, all registered models and the ground stair landing", () => {
    const forecourt = primeRideForecourt(layout);
    const ground = showroomNavigation(layout, primeRideGroundObstacles(layout));
    expect(forecourt.route(layout.exteriorSpawn, layout.exteriorDoor)?.at(-1)).toEqual(
      layout.exteriorDoor,
    );
    expect(forecourt.canWalk(layout.threshold)).toBe(false);
    expect(ground.route(layout.entrance, spaces.groundStairs)?.at(-1)).toEqual(spaces.groundStairs);
    expect(ground.route(spaces.groundStairs, layout.entrance)?.at(-1)).toEqual(layout.entrance);
    expect(layout.bays).toHaveLength(models.length);
    for (const index of models.keys()) {
      const approach = ground.approach(layout.entrance, index);
      expect(approach?.length).toBeGreaterThan(1);
      const standingPoint = approach!.at(-1)!;
      expect(ground.route(standingPoint, layout.entrance)?.at(-1)).toEqual(layout.entrance);
    }
  });

  it("routes through the glass doorways and back to the stair landing without crossing walls", () => {
    const upper = primeRideUpperFloor(layout);
    expect(upper.canWalk([spaces.side / 3, spaces.corridorWall - 1])).toBe(false);
    expect(upper.canWalk([0, spaces.galleryEdge + 0.1])).toBe(false);
    for (const room of spaces.upperStops) {
      expect(upper.route(spaces.upperStairs, room.point)?.at(-1)).toEqual(room.point);
      expect(upper.route(room.point, spaces.upperStairs)?.at(-1)).toEqual(spaces.upperStairs);
    }
  });
});
