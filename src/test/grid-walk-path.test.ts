import { describe, expect, it } from "vitest";
import { findGridWalkPath, type WalkPoint } from "@/game/grid-walk-path";

describe("grid walk path", () => {
  const canWalk = ([x, z]: WalkPoint) =>
    Math.abs(x) <= 2 && Math.abs(z) <= 2 &&
    (Math.abs(z) > 0.2 || Math.abs(x - 0.25) < 0.12);

  it("finds an offset narrow doorway using the finer grid", () => {
    const path = findGridWalkPath([0, -1], [0, 1], canWalk);
    expect(path).not.toBeNull();
    expect(path?.every(canWalk)).toBe(true);
    expect(path?.at(-1)).toEqual([0, 1]);
  });

  it("rejects a sealed wall and invalid endpoints", () => {
    const sealed = ([x, z]: WalkPoint) => Math.abs(x) <= 2 && Math.abs(z) <= 2 && Math.abs(z) > 0.2;
    expect(findGridWalkPath([0, -1], [0, 1], sealed)).toBeNull();
    expect(findGridWalkPath([0, -1], [0, 0], canWalk)).toBeNull();
    expect(findGridWalkPath([NaN, 0], [0, 1], canWalk)).toBeNull();
  });
});
