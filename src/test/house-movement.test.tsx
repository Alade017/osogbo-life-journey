import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useHouseMovement, useVenueMovement } from "@/hooks/use-house-movement";
let frames: Map<number, FrameRequestCallback>, id: number, now: number;
beforeEach(() => {
  window.sessionStorage.clear();
  frames = new Map();
  id = 0;
  now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
    frames.set(++id, callback);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => frames.delete(id));
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
function runFrame(stamp: number) {
  const pending = [...frames.values()];
  frames.clear();
  act(() => pending.forEach((f) => f(stamp)));
}
function tick() {
  now += 50;
  runFrame(now);
}
it("keeps the starting waypoint valid when the first frame predates the click", async () => {
  now = 100;
  const origin = [0, 0.06, 0] as [number, number, number];
  const { result } = renderHook(() => useHouseMovement("room", origin));
  let arrived!: Promise<boolean>;
  act(() => {
    arrived = result.current.walk([origin, [0.25, 0.06, 0]]);
  });
  runFrame(98);
  expect(result.current.position).toEqual(origin);
  for (let i = 0; i < 3; i++) tick();
  expect(await arrived).toBe(true);
  expect(result.current.position).toEqual([0.25, 0.06, 0]);
});
it("interpolates height along a stair path and reaches the elevated landing", async () => {
  const { result } = renderHook(() => useHouseMovement("stairs", [0, 0.06, 0]));
  let arrived!: Promise<boolean>;
  act(() => {
    arrived = result.current.walk([[0, 1.5, -2]]);
  });
  for (let i = 0; i < 5; i++) tick();
  expect(result.current.position[1]).toBeGreaterThan(0.06);
  expect(result.current.position[1]).toBeLessThan(1.5);
  for (let i = 0; i < 30; i++) tick();
  expect(await arrived).toBe(true);
  expect(result.current.position).toEqual([0, 1.5, -2]);
});
it("rests at the last waypoint reached and resolves false when walking is cancelled", async () => {
  const { result } = renderHook(() => useHouseMovement("room", [0, 0.06, 0]));
  let arrived!: Promise<boolean>;
  act(() => {
    arrived = result.current.walk([
      [1, 0.06, 0],
      [1, 0.06, 1],
    ]);
  });
  tick();
  expect(result.current.walking).toBe(true);
  act(() => result.current.cancel());
  expect(await arrived).toBe(false);
  tick();
  expect(result.current.walking).toBe(false);
  // No waypoint was reached yet, so the character rests at its start rather than mid-step.
  expect(result.current.position).toEqual([0, 0.06, 0]);
});
it("finishes a route and cancels the previous promise when a new destination is chosen", async () => {
  const { result } = renderHook(() => useHouseMovement("room", [0, 0.06, 0]));
  let first!: Promise<boolean>, second!: Promise<boolean>;
  act(() => {
    first = result.current.walk([[2, 0.06, 0]]);
  });
  tick();
  act(() => {
    second = result.current.walk([
      [0.5, 0.06, 0],
      [0.5, 0.06, 0.5],
    ]);
  });
  expect(await first).toBe(false);
  for (let i = 0; i < 20; i++) tick();
  expect(await second).toBe(true);
  expect(result.current.position).toEqual([0.5, 0.06, 0.5]);
  expect(result.current.walking).toBe(false);
});
it("stops pending walking when the room unmounts so the task cannot start after leaving", async () => {
  const { result, unmount } = renderHook(() => useHouseMovement("room", [0, 0.06, 0]));
  let arrived!: Promise<boolean>;
  act(() => {
    arrived = result.current.walk([[2, 0.06, 0]]);
  });
  unmount();
  expect(await arrived).toBe(false);
  expect(frames.size).toBe(0);
});

it("keeps saved house positions separate from a venue's entry floor", () => {
  const entrance = [0, 0.06, 0] as const;
  const saved = [2, 3.55, 4] as const;
  const venue = renderHook(() => useVenueMovement("position-test", [...entrance], 4));
  act(() => venue.result.current.place([...saved]));
  venue.unmount();
  expect(window.sessionStorage.getItem("osun:house:position:position-test")).toBeNull();

  window.sessionStorage.setItem("osun:house:position:position-test", JSON.stringify(saved));
  const reloadedVenue = renderHook(() => useVenueMovement("position-test", [...entrance], 4));
  expect(reloadedVenue.result.current.position).toEqual(entrance);
  const house = renderHook(() => useHouseMovement("position-test", [...entrance]));
  expect(house.result.current.position).toEqual(saved);
});

it("keeps the current venue position when movement is interrupted between frames", async () => {
  const { result } = renderHook(() => useVenueMovement("venue", [0, 0.06, 0]));
  let first!: Promise<boolean>;
  act(() => {
    first = result.current.walk([[2, 0.06, 0]]);
  });
  tick();
  now += 10;
  runFrame(now);
  const stopped = [...result.current.positionRef.current];
  act(() => result.current.cancel());
  expect(await first).toBe(false);
  expect(result.current.position).toEqual(stopped);
  expect(result.current.position[0]).toBeGreaterThan(0);
  expect(result.current.walking).toBe(false);
  expect(frames.size).toBe(0);
});

it("starts a fresh venue visit at the entrance after an interrupted route", async () => {
  const entrance = [0, 0.06, 0] as const;
  const visit = renderHook(() => useVenueMovement("shop", [...entrance]));
  let arrival!: Promise<boolean>;
  act(() => {
    arrival = visit.result.current.walk([[2, 0.06, 0]]);
  });
  tick();
  visit.unmount();
  expect(await arrival).toBe(false);
  expect(frames.size).toBe(0);
  const next = renderHook(() => useVenueMovement("shop", [...entrance]));
  expect(next.result.current.position).toEqual(entrance);
});
