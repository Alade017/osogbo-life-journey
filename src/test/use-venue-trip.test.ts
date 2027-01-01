import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const travelToLocation = vi.hoisted(() => vi.fn());
vi.mock("@/lib/game", () => ({ rpc: { travelToLocation } }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

import { useVenueTrip } from "@/hooks/use-venue-trip";

describe("useVenueTrip", () => {
  it("books on the server and plays the trip from the returned travel minutes", async () => {
    travelToLocation.mockResolvedValueOnce({ location_id: "clinic", travel_minutes: 20 });
    const { result } = renderHook(() => useVenueTrip());

    await act(async () => {
      await result.current.start("clinic", "keke");
    });

    expect(travelToLocation).toHaveBeenCalledWith({ locationId: "clinic", mode: "keke" });
    await waitFor(() => expect(result.current.state.phase).toBe("walking"));
    expect(result.current.state.driveSeconds).toBe(20);
  });

  it("returns to idle when the server refuses the trip", async () => {
    travelToLocation.mockRejectedValueOnce(new Error("Not enough in-game Naira"));
    const { result } = renderHook(() => useVenueTrip());

    await act(async () => {
      await result.current.start("clinic", "okada");
    });

    expect(result.current.state.phase).toBe("idle");
  });
});
