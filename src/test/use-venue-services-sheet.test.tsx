import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useVenueServicesSheet } from "@/hooks/use-venue-services-sheet";

describe("useVenueServicesSheet", () => {
  it("opens once when the player enters a venue with services", () => {
    const { result } = renderHook(() =>
      useVenueServicesSheet({ isHere: true, locationId: "loc-1", hasServices: true }),
    );
    expect(result.current[0]).toBe(true);
  });

  it("stays closed when the venue has no services", () => {
    const { result } = renderHook(() =>
      useVenueServicesSheet({ isHere: true, locationId: "loc-1", hasServices: false }),
    );
    expect(result.current[0]).toBe(false);
  });

  it("does not reopen after Cancel while the player stays", () => {
    const { result, rerender } = renderHook(
      (props: { isHere: boolean }) =>
        useVenueServicesSheet({ ...props, locationId: "loc-1", hasServices: true }),
      { initialProps: { isHere: true } },
    );
    act(() => result.current[1](false));
    rerender({ isHere: true });
    expect(result.current[0]).toBe(false);
  });

  it("opens again on the next visit after leaving", () => {
    const { result, rerender } = renderHook(
      (props: { isHere: boolean }) =>
        useVenueServicesSheet({ ...props, locationId: "loc-1", hasServices: true }),
      { initialProps: { isHere: true } },
    );
    act(() => result.current[1](false));
    rerender({ isHere: false });
    rerender({ isHere: true });
    expect(result.current[0]).toBe(true);
  });

  it("opens when services appear after the places finish loading", () => {
    const { result, rerender } = renderHook(
      (props: { hasServices: boolean }) =>
        useVenueServicesSheet({ isHere: true, locationId: "loc-1", ...props }),
      { initialProps: { hasServices: false } },
    );
    expect(result.current[0]).toBe(false);
    rerender({ hasServices: true });
    expect(result.current[0]).toBe(true);
  });
});
