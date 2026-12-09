// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNeighborhoodCameraFollow } from "@/hooks/use-neighborhood-camera-follow";
import { NEIGHBORHOOD_CAMERA } from "@/components/3d/world-theme";

describe("neighborhood automatic camera follow", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  function setup() {
    const resetZoom = vi.fn();
    const initialProps = { id: "local", x: 7 as number | undefined, y: 6 as number | undefined };
    return { resetZoom, ...renderHook(
      ({ id, x, y }) => useNeighborhoodCameraFollow(id, x, y, resetZoom),
      { initialProps },
    ) };
  }

  it("starts at the default view and follows confirmed movement until the idle delay", () => {
    const { result, rerender, resetZoom, unmount } = setup();
    expect(result.current.following).toBe(false);
    rerender({ id: "local", x: 7.1, y: 6 });
    expect(result.current.automatic).toBe(true);
    act(() => vi.advanceTimersByTime(NEIGHBORHOOD_CAMERA.movementIdleMs - 1));
    expect(result.current.following).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.following).toBe(false);
    expect(resetZoom).toHaveBeenCalledWith(NEIGHBORHOOD_CAMERA.defaultZoom);
    unmount();
  });

  it("extends the idle deadline on further movement, but not on identical positions", () => {
    const { result, rerender, unmount } = setup();
    const delay = NEIGHBORHOOD_CAMERA.movementIdleMs;
    rerender({ id: "local", x: 7.1, y: 6 });
    act(() => vi.advanceTimersByTime(delay - 1));
    rerender({ id: "local", x: 7.2, y: 6 });
    act(() => vi.advanceTimersByTime(delay - 1));
    rerender({ id: "local", x: 7.2, y: 6 });
    expect(result.current.automatic).toBe(true);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current.automatic).toBe(false);
    unmount();
  });

  it("keeps automatic following active when manual following is disabled during movement", () => {
    const { result, rerender, unmount } = setup();
    act(() => result.current.setManualFollow(true));
    expect(result.current.following).toBe(true);
    expect(result.current.automatic).toBe(false);
    rerender({ id: "local", x: 7.1, y: 6 });
    act(() => result.current.setManualFollow(false));
    expect(result.current.following).toBe(true);
    act(() => vi.advanceTimersByTime(NEIGHBORHOOD_CAMERA.movementIdleMs));
    expect(result.current.following).toBe(false);
    unmount();
  });

  it("clears the old idle timer on a session change or unmount", () => {
    const { result, rerender, resetZoom, unmount } = setup();
    rerender({ id: "local", x: 7.1, y: 6 });
    rerender({ id: "new-session", x: 9, y: 8 });
    expect(result.current.following).toBe(false);
    act(() => vi.advanceTimersByTime(NEIGHBORHOOD_CAMERA.movementIdleMs));
    expect(resetZoom).not.toHaveBeenCalled();
    rerender({ id: "new-session", x: 9.1, y: 8 });
    unmount();
    act(() => vi.advanceTimersByTime(NEIGHBORHOOD_CAMERA.movementIdleMs));
    expect(resetZoom).not.toHaveBeenCalled();
  });
});
