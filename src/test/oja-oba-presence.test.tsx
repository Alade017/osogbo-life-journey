import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useOjaObaPresence } from "@/hooks/use-oja-oba-presence";

type ChannelStatus = (value: string) => void;
const realtime = vi.hoisted(() => {
  const state = {
    sync: () => {},
    status: (() => {}) as ChannelStatus,
    track: vi.fn().mockResolvedValue("ok"),
    remove: vi.fn().mockResolvedValue("ok"),
    players: {} as Record<string, unknown[]>,
  };
  const channel = {
    on: (_kind: string, _event: unknown, sync: () => void) => {
      state.sync = sync;
    },
    subscribe: (status: ChannelStatus) => {
      state.status = status;
    },
    presenceState: () => state.players,
    track: state.track,
  };
  return { ...state, state, channel: vi.fn(() => channel) };
});
vi.mock("@/integrations/supabase/client", () => ({
  supabase: { channel: realtime.channel, removeChannel: realtime.remove },
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("Oja-Oba scene presence", () => {
  const gate = { x: 0, z: 25, facing: "north" as const, walking: false };

  it("publishes movement, filters other players by walkable positions, and cleans up", async () => {
    vi.useFakeTimers();
    const { result, rerender, unmount } = renderHook(
      (pose) => useOjaObaPresence("market-id", "me", "Lola", "female", pose),
      { initialProps: { ...gate } },
    );
    await act(async () => realtime.state.status("SUBSCRIBED"));
    expect(realtime.channel).toHaveBeenCalledWith("oja-oba-scene:v1:market-id", expect.anything());
    expect(realtime.track).toHaveBeenCalledWith({ ...gate, name: "Lola", gender: "female" });

    realtime.state.players = {
      me: [{ ...gate, name: "Lola" }],
      trader: [{ ...gate, z: 17, name: "Bayo" }],
      invalid: [{ ...gate, x: 20, name: "Outside the gate" }],
    };
    act(() => realtime.state.sync());
    expect(result.current.visitors).toEqual([expect.objectContaining({ id: "trader", z: 17 })]);

    rerender({ ...gate, z: 24, walking: true });
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(realtime.track).toHaveBeenLastCalledWith(
      expect.objectContaining({ z: 24, walking: true }),
    );
    await act(() => vi.advanceTimersByTimeAsync(350));
    expect(realtime.track).toHaveBeenCalledTimes(2);

    act(() => realtime.state.status("CHANNEL_ERROR"));
    expect(result.current).toEqual({ connected: false, visitors: [] });
    unmount();
    expect(realtime.remove).toHaveBeenCalledTimes(1);
  });
});
