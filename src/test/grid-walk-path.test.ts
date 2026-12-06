import { describe, expect, it } from "vitest";
import {
  findGridWalkPath,
  nearestWalkPoint,
  walkPathDistance,
  type WalkPoint,
} from "@/game/grid-walk-path";

describe("grid walk path", () => {
  const canWalk = ([x, z]: WalkPoint) =>
    Math.abs(x) <= 2 && Math.abs(z) <= 2 && (Math.abs(z) > 0.2 || Math.abs(x - 0.25) < 0.12);

  it("finds an offset narrow doorway using the finer grid", () => {
    const path = findGridWalkPath([0, -1], [0, 1], canWalk);
    expect(path).not.toBeNull();
    expect(path?.every(canWalk)).toBe(true);
    expect(path?.at(-1)).toEqual([0, 1]);
  });

  it("returns through the narrow entrance with clear movement segments", () => {
    for (const [from, to] of [
      [
        [0, -1],
        [0, 1],
      ],
      [
        [0, 1],
        [0, -1],
      ],
    ] as const) {
      const path = findGridWalkPath(from, to, canWalk);
      expect(path).not.toBeNull();
      if (!path) throw new Error("expected entrance route");
      expect(path.at(-1)).toEqual(to);
      for (let index = 1; index < path.length; index++) {
        const a = path[index - 1]!;
        const b = path[index]!;
        for (let sample = 0; sample <= 10; sample++) {
          const t = sample / 10;
          expect(canWalk([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])).toBe(true);
        }
      }
    }
  });

  it("compares physical distance independently of waypoint density", () => {
    expect(
      walkPathDistance([
        [0, 0],
        [0.25, 0],
        [0.5, 0],
        [0.75, 0],
        [1, 0],
      ]),
    ).toBe(1);
    expect(
      walkPathDistance([
        [0, 0],
        [1.5, 0],
      ]),
    ).toBe(1.5);
    expect(
      walkPathDistance([
        [0, 0],
        [0, 0],
        [3, 4],
      ]),
    ).toBe(5);
  });

  it("rejects a sealed wall and invalid endpoints", () => {
    const sealed = ([x, z]: WalkPoint) => Math.abs(x) <= 2 && Math.abs(z) <= 2 && Math.abs(z) > 0.2;
    expect(findGridWalkPath([0, -1], [0, 1], sealed)).toBeNull();
    expect(findGridWalkPath([0, -1], [0, 0], canWalk)).toBeNull();
    expect(findGridWalkPath([NaN, 0], [0, 1], canWalk)).toBeNull();
  });
});

it("preserves exact walkable taps and finds nearby quarter-unit clearance", () => {
  const clear = ([x, z]: WalkPoint) => x >= 0.2 && x <= 0.4 && Math.abs(z) <= 1;
  expect(nearestWalkPoint([0.3, 0.1], clear)).toEqual([0.3, 0.1]);
  expect(nearestWalkPoint([0, 0], clear)).toEqual([0.25, 0]);
  expect(nearestWalkPoint([NaN, 0], clear)).toBeNull();
});

it("takes a direct unobstructed route without expanding grid nodes", () => {
  expect(findGridWalkPath([0, 0], [4, 0], () => true, 1)).toEqual([
    [0, 0],
    [4, 0],
  ]);
});

it("uses an alternative clear grid join when the nearest snapped endpoint is blocked", () => {
  const clear = ([x, z]: WalkPoint) =>
    Math.abs(x) <= 3 &&
    Math.abs(z) <= 3 &&
    !(Math.abs(x) < 0.08 && Math.abs(z) < 0.08) &&
    !(Math.abs(x - 1) < 0.2 && Math.abs(z) < 0.4);
  const path = findGridWalkPath([0.1, 0], [2, 0], clear);
  expect(path).not.toBeNull();
  expect(path?.at(-1)).toEqual([2, 0]);
});

it("rejects unbounded coordinate distances without scanning the entire segment", () => {
  expect(findGridWalkPath([0, 0], [1e100, 0], () => true)).toBeNull();
});

it("supports finer snapping for rasterized interiors", () => {
  const clear = ([x, z]: WalkPoint) => x === 0.125 && z === 0;
  expect(nearestWalkPoint([0, 0], clear, 1, 0.125)).toEqual([0.125, 0]);
  expect(nearestWalkPoint([0, 0], clear, 1, 0)).toBeNull();
});
