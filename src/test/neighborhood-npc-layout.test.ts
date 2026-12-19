// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  neighborhoodNpcAvoidanceStep,
  neighborhoodNpcCrowdRecoveryPoint,
  neighborhoodNpcRouteStatus,
  neighborhoodNpcPathWithFallback,
} from "@/game/neighborhood-npc-layout";

const current = { x: 0, y: 0 };
const bounds = { left: -100, top: -100, width: 200, height: 200 };

describe("NPC actor segment clearance", () => {
  it("does not cross an already overlapping actor to reach the opposite side", () => {
    const blocker = { x: 0.2, y: 0 };
    const next = neighborhoodNpcAvoidanceStep(current, { x: 2, y: 0 }, [blocker], 2, 1);
    expect(next.x).toBeLessThanOrEqual(0);
    expect(Math.hypot(next.x - blocker.x, next.y)).toBeGreaterThan(0.2);
  });

  it("keeps direct movement when no blocker exists", () => {
    expect(neighborhoodNpcAvoidanceStep(current, { x: 2, y: 0 }, [], 1)).toEqual({ x: 1, y: 0 });
  });

  it("rejects crowd escape segments that cross nearby actors", () => {
    const blockers = [
      { x: 0.6, y: 0 },
      { x: -1.1, y: 0.2 },
      { x: -1.1, y: -0.2 },
    ];
    const next = neighborhoodNpcCrowdRecoveryPoint(current, blockers, [], bounds, 0.5);
    expect(next).not.toBeNull();
    if (!next) throw new Error("expected recovery point");
    for (const blocker of blockers) {
      const lengthSquared = next.x ** 2 + next.y ** 2;
      const t = Math.max(0, Math.min(1, (blocker.x * next.x + blocker.y * next.y) / lengthSquared));
      expect(Math.hypot(blocker.x - t * next.x, blocker.y - t * next.y)).toBeGreaterThanOrEqual(
        0.5,
      );
    }
  });

  it("returns no recovery point when the surrounding crowd blocks every direction", () => {
    const blockers = Array.from({ length: 8 }, (_, index) => {
      const angle = (index * Math.PI) / 4;
      return { x: Math.cos(angle) * 0.6, y: Math.sin(angle) * 0.6 };
    });
    expect(neighborhoodNpcCrowdRecoveryPoint(current, blockers, [], bounds, 0.5)).toBeNull();
  });
});

describe("NPC arrival lifecycle", () => {
  const destination = { x: 5, y: 0 };
  it("does not report arrival when a route is missing or exhausted away from its destination", () => {
    expect(neighborhoodNpcRouteStatus(current, destination, [], 0)).toBe("blocked");
    expect(neighborhoodNpcRouteStatus(current, destination, [current], 1)).toBe("blocked");
  });
  it("continues walking when an intermediate waypoint remains", () => {
    expect(neighborhoodNpcRouteStatus(current, destination, [current, destination], 0)).toBe(
      "walking",
    );
  });
  it("reports arrival only within the destination tolerance after the route ends", () => {
    expect(neighborhoodNpcRouteStatus({ x: 4.98, y: 0 }, destination, [destination], 1)).toBe(
      "arrived",
    );
    expect(neighborhoodNpcRouteStatus({ x: 4.9, y: 0 }, destination, [destination], 1)).toBe(
      "blocked",
    );
  });
});

it("rejects malformed NPC movement requests", () => {
  expect(neighborhoodNpcAvoidanceStep(current, { x: 2, y: 0 }, [], NaN)).toEqual(current);
  expect(neighborhoodNpcAvoidanceStep(current, { x: Infinity, y: 0 }, [], 1)).toEqual(current);
  expect(neighborhoodNpcAvoidanceStep(current, { x: 2, y: 0 }, [], 1, undefined, [], undefined, 1, NaN)).toEqual(current);
  expect(neighborhoodNpcPathWithFallback(current, { x: 2, y: 0 }, [], bounds, [], 0.25, NaN)).toBeNull();
  expect(neighborhoodNpcCrowdRecoveryPoint(current, [{ x: 1, y: 0 }], [], bounds, NaN)).toBeNull();
});


describe("scene-scaled NPC path clearance", () => {
  it("allows a narrow authored corridor when the caller supplies scene-unit clearance", () => {
    const bounds = { left: 0, top: 0, width: 50, height: 50 };
    const walls = [
      { left: 24, top: 0, width: 2, height: 24 },
      { left: 24, top: 26, width: 2, height: 24 },
    ];
    const start = { x: 22, y: 25 };
    const destination = { x: 28, y: 25 };

    expect(neighborhoodNpcPathWithFallback(
      start, destination, walls, bounds, [], 0.25,
    )).toBeNull();
    const route = neighborhoodNpcPathWithFallback(
      start, destination, walls, bounds, [], 0.25, 0.1,
    );
    expect(route).not.toBeNull();
    expect(route?.at(-1)).toEqual(destination);
  });
  it("can route an NPC through the authored residential door clearance", () => {
    const bounds = { left: -5, top: -5, width: 10, height: 10 };
    const wall = [
      { left: -0.1, top: -5, width: 0.2, height: 4.685 },
      { left: -0.1, top: 0.315, width: 0.2, height: 4.685 },
    ];
    const start = { x: -2, y: 0 };
    const destination = { x: 2, y: 0 };

    expect(neighborhoodNpcPathWithFallback(
      start, destination, wall, bounds, [], 0.15, 0.1,
    )).not.toBeNull();
    expect(neighborhoodNpcPathWithFallback(
      start, destination, wall, bounds, [], 0.15, 0.825,
    )).toBeNull();
  });

});
