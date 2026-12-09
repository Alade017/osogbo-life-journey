// @vitest-environment node
import { describe, expect, it } from "vitest";
import { CITY_CENTRE_AREA, OKE_FIA_AREA, type NeighborhoodArea } from "@/game/neighborhood-model";
import {
  AMBIENT_RESIDENT_COUNT,
  ambientPauseMs,
  ambientResidentRoster,
  buildAmbientPlan,
  nextAmbientTarget,
} from "@/game/neighborhood-residents";
import type { GroundRect } from "@/game/neighborhood-geometry";

const AREAS: readonly NeighborhoodArea[] = [CITY_CENTRE_AREA, OKE_FIA_AREA];

function insideRect(point: { x: number; y: number }, rect: GroundRect) {
  return (
    point.x >= rect.left &&
    point.x <= rect.left + rect.width &&
    point.y >= rect.top &&
    point.y <= rect.top + rect.height
  );
}

function clearOfBuildings(point: { x: number; y: number }, occupied: readonly GroundRect[]) {
  return !occupied.some((rect) => insideRect(point, rect));
}

describe("ambient residents", () => {
  it.each(AREAS.map((area) => [area.slug, area] as const))(
    "%s has a full roster of residents",
    (_slug, area) => {
      const roster = ambientResidentRoster(area);
      expect(roster).toHaveLength(AMBIENT_RESIDENT_COUNT);
      expect(new Set(roster.map((resident) => resident.id)).size).toBe(AMBIENT_RESIDENT_COUNT);
    },
  );

  it.each(AREAS.map((area) => [area.slug, area] as const))(
    "%s residents start on clear ground inside the district",
    (_slug, area) => {
      const plan = buildAmbientPlan(area);
      for (const resident of ambientResidentRoster(area, plan)) {
        expect(insideRect(resident.start, plan.bounds)).toBe(true);
        expect(clearOfBuildings(resident.start, plan.occupied)).toBe(true);
      }
    },
  );

  it.each(AREAS.map((area) => [area.slug, area] as const))(
    "%s residents do not start on top of each other",
    (_slug, area) => {
      const starts = ambientResidentRoster(area).map((resident) => resident.start);
      for (let i = 0; i < starts.length; i += 1) {
        for (let j = i + 1; j < starts.length; j += 1) {
          const a = starts[i]!;
          const b = starts[j]!;
          expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(20);
        }
      }
    },
  );

  it.each(AREAS.map((area) => [area.slug, area] as const))(
    "%s rosters are the same every time",
    (_slug, area) => {
      expect(ambientResidentRoster(area)).toEqual(ambientResidentRoster(area));
    },
  );

  it.each(AREAS.map((area) => [area.slug, area] as const))(
    "%s residents keep walking to clear, different places",
    (_slug, area) => {
      const plan = buildAmbientPlan(area);
      for (const resident of ambientResidentRoster(area, plan)) {
        let here = resident.start;
        for (let step = 1; step <= 4; step += 1) {
          const next = nextAmbientTarget(plan, resident.index, step, here);
          expect(insideRect(next, plan.bounds)).toBe(true);
          expect(clearOfBuildings(next, plan.occupied)).toBe(true);
          expect(Math.hypot(next.x - here.x, next.y - here.y)).toBeGreaterThan(30);
          here = next;
        }
      }
    },
  );

  it("uses supplied population identities without creating additional residents", () => {
    const identities = [{ id: "population-npc-test", name: "Test Resident" }];
    const roster = ambientResidentRoster(
      CITY_CENTRE_AREA,
      buildAmbientPlan(CITY_CENTRE_AREA),
      8,
      identities,
    );
    expect(roster).toHaveLength(1);
    expect(roster[0]).toMatchObject(identities[0]!);
    expect(
      ambientResidentRoster(CITY_CENTRE_AREA, buildAmbientPlan(CITY_CENTRE_AREA), 8, []),
    ).toEqual([]);
  });

  it("supports procedural districts without a baked environment", () => {
    const area: NeighborhoodArea = {
      slug: "procedural-test",
      name: "Procedural test district",
      style: CITY_CENTRE_AREA.style,
      objects: [{ id: "home", name: "Home", kind: "home", walkIn: true, x: 320, y: 300 }],
      roads: [{ id: "main", axis: "horizontal", offset: 300, width: 80, type: "street" }],
      obstacles: [],
    };
    const bounds = { left: 0, top: 0, width: 640, height: 560 };
    const plan = buildAmbientPlan(area, bounds);
    expect(plan.bounds).toEqual({ left: 40, top: 40, width: 560, height: 480 });
    const roster = ambientResidentRoster(area, plan);
    expect(roster.length).toBeGreaterThan(0);
    expect(roster.every((resident) => insideRect(resident.start, plan.bounds))).toBe(true);
  });

  it("handles an empty district without crashing the renderer", () => {
    const area: NeighborhoodArea = {
      slug: "empty-test", name: "Empty test district",
      style: CITY_CENTRE_AREA.style, objects: [], roads: [], obstacles: [],
    };
    const plan = buildAmbientPlan(area);
    expect(ambientResidentRoster(area, plan)).toEqual([]);
    expect(nextAmbientTarget(plan, 0, 1, { x: 200, y: 200 })).toEqual({ x: 200, y: 200 });
  });

  it("never places the same registered identity twice", () => {
    const identity = { id: "population-npc-test", name: "Test Resident" };
    const roster = ambientResidentRoster(
      CITY_CENTRE_AREA,
      buildAmbientPlan(CITY_CENTRE_AREA),
      AMBIENT_RESIDENT_COUNT,
      [identity, identity],
    );
    expect(roster).toHaveLength(1);
    expect(roster[0]).toMatchObject(identity);
  });

  it("pauses between walks for a few seconds, not forever or instantly", () => {
    for (let step = 0; step < 10; step += 1) {
      const pause = ambientPauseMs(3, step);
      expect(pause).toBeGreaterThanOrEqual(2500);
      expect(pause).toBeLessThan(8500);
    }
  });
});
