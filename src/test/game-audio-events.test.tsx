import { renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useGameAudioEvents } from "../hooks/use-game-audio-events";

const state = vi.hoisted(() => ({
  character: { id: "a", level: 1, xp: 10, health: 50, energy: 40 },
  chains: [] as Array<{ id: string; claimed: boolean; steps: Array<{ completed: boolean }> }>,
  play: vi.fn(),
}));

const chain = (id: string, status: "active" | "ready" | "claimed") => ({
  id,
  claimed: status === "claimed",
  steps:
    status === "active"
      ? [{ completed: true }, { completed: false }]
      : [{ completed: true }, { completed: true }],
});

vi.mock("@/hooks/use-mission-chains", () => ({
  useMissionChains: () => ({ chains: state.chains }),
}));
vi.mock("@/lib/mission-chain-service", () => ({
  isChainReady: (c: { claimed: boolean; steps: Array<{ completed: boolean }> }) =>
    !c.claimed && c.steps.length > 0 && c.steps.every((s) => s.completed),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: (query: { kind: string }) => ({ data: state.character, kind: query.kind }),
}));
vi.mock("@/lib/game", () => ({
  q: { character: () => ({ kind: "character" }) },
}));
vi.mock("@/lib/game-audio", () => ({ playGameSound: state.play }));

beforeEach(() => {
  state.character = { id: "a", level: 1, xp: 10, health: 50, energy: 40 };
  state.chains = [chain("m1", "active")];
  state.play.mockClear();
});

it("plays XP and recovery effects only after confirmed increases", () => {
  const { rerender } = renderHook(useGameAudioEvents);
  expect(state.play).not.toHaveBeenCalled();
  state.character = { ...state.character, xp: 12 };
  rerender();
  expect(state.play).toHaveBeenCalledExactlyOnceWith("xp-gain");
  state.play.mockClear();
  state.character = { ...state.character, health: 55 };
  rerender();
  expect(state.play).toHaveBeenCalledExactlyOnceWith("health-recharge");
  state.play.mockClear();
  state.character = { ...state.character, energy: 45 };
  rerender();
  expect(state.play).toHaveBeenCalledExactlyOnceWith("energy-recharge");
  state.play.mockClear();
  state.character = { ...state.character };
  rerender();
  expect(state.play).not.toHaveBeenCalled();
});

it("prioritizes level-up and ignores character switches and resource decreases", () => {
  const { rerender } = renderHook(useGameAudioEvents);
  state.character = { ...state.character, level: 2, xp: 30 };
  rerender();
  expect(state.play).toHaveBeenCalledExactlyOnceWith("level-up");
  state.play.mockClear();
  state.character = { id: "b", level: 5, xp: 500, health: 100, energy: 100 };
  rerender();
  expect(state.play).not.toHaveBeenCalled();
  state.character = { ...state.character, health: 90, energy: 90 };
  rerender();
  expect(state.play).not.toHaveBeenCalled();
});

it("sounds once when a chain becomes ready and once when its reward is claimed", () => {
  const { rerender } = renderHook(useGameAudioEvents);
  state.chains = [chain("m1", "ready")];
  rerender();
  expect(state.play).toHaveBeenCalledExactlyOnceWith("mission-complete");
  state.play.mockClear();
  state.chains = [...state.chains];
  rerender();
  expect(state.play).not.toHaveBeenCalled();
  state.chains = [chain("m1", "claimed")];
  rerender();
  expect(state.play).toHaveBeenCalledExactlyOnceWith("reward");
  state.play.mockClear();
  state.chains = [...state.chains];
  rerender();
  expect(state.play).not.toHaveBeenCalled();
});

it("skips ready chains on initial load, newly loaded chains and character changes", () => {
  state.chains = [chain("m1", "ready")];
  const { rerender } = renderHook(useGameAudioEvents);
  expect(state.play).not.toHaveBeenCalled();
  state.chains = [...state.chains, chain("m2", "ready")];
  rerender();
  expect(state.play).not.toHaveBeenCalled();
  state.character = { ...state.character, id: "b" };
  state.chains = [chain("m1", "claimed")];
  rerender();
  expect(state.play).not.toHaveBeenCalled();
});
