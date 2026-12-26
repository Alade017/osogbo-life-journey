import { describe, expect, it, vi } from "vitest";
import { createMapPlaceActionHandler } from "@/lib/map-place-action.server";

const requestId = "123e4567-e89b-42d3-a456-426614174000";

function postAction(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://local/api/map/action", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
}

describe("timed map activities", () => {
  it("finishes a timed activity through the complete command without a landmark", async () => {
    const complete = vi.fn(async () => ({ status: "complete", action_id: "club-social" }));
    const perform = vi.fn();
    const handler = createMapPlaceActionHandler({
      authenticate: async () => "player-1",
      perform,
      complete,
    });
    const response = await handler(postAction({ command: "complete" }));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: "complete", action_id: "club-social" });
    expect(complete).toHaveBeenCalledWith("player-1");
    expect(perform).not.toHaveBeenCalled();
  });

  it("cancels a timed activity through the cancel command", async () => {
    const cancel = vi.fn(async () => ({ status: "cancelled" }));
    const handler = createMapPlaceActionHandler({
      authenticate: async () => "player-1",
      perform: vi.fn(),
      cancel,
    });
    const response = await handler(postAction({ command: "cancel" }));
    expect(await response.json()).toEqual({ status: "cancelled" });
    expect(cancel).toHaveBeenCalledWith("player-1");
  });

  it("returns a conflict when no timed activity is running", async () => {
    const handler = createMapPlaceActionHandler({
      authenticate: async () => "player-1",
      perform: vi.fn(),
      complete: async () => {
        throw new Error("NO_ACTIVE_ACTION");
      },
    });
    const response = await handler(postAction({ command: "complete" }));
    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({ error: { code: "NO_ACTIVE_ACTION" } });
  });

  it("returns a started status when a timed activity begins", async () => {
    const perform = vi.fn(async () => ({
      action_id: "club-social",
      status: "started",
      label: "Join a social hour",
      ends_at: "2026-12-10T05:10:00.000Z",
    }));
    const handler = createMapPlaceActionHandler({ authenticate: async () => "player-1", perform });
    const response = await handler(
      postAction(
        { landmarkId: "lantern-club", actionId: "club-social" },
        { "Idempotency-Key": requestId },
      ),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ status: "started" });
    expect(perform).toHaveBeenCalledTimes(1);
  });
});
