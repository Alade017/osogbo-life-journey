import { renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGameScreenAlerts } from "@/hooks/use-game-screen-alerts";

const state = vi.hoisted(() => ({
  characterId: "character-1",
  ready: true,
  needs: {
    hunger: 60,
    energy: 60,
    hygiene: 60,
    bladder: 60,
    fun: 60,
    social: 60,
  },
  chains: [] as Array<{
    id: string;
    title: string;
    claimed: boolean;
    steps: Array<{ completed: boolean }>;
  }>,
  warning: vi.fn(),
  message: vi.fn(),
  success: vi.fn(),
}));

vi.mock("@/components/game/GameTimeProvider", () => ({
  useGameTime: () => ({
    ready: state.ready,
    simulation: {
      character: { id: state.characterId },
      needs: state.needs,
    },
  }),
}));

vi.mock("@/hooks/use-missions", () => ({
  useMissions: () => ({ characterId: state.characterId }),
}));
vi.mock("@/hooks/use-mission-chains", () => ({
  useMissionChains: () => ({ chains: state.chains }),
}));
vi.mock("@/lib/mission-chain-service", () => ({
  isChainReady: (c: { claimed: boolean; steps: Array<{ completed: boolean }> }) =>
    !c.claimed && c.steps.length > 0 && c.steps.every((x) => x.completed),
}));

vi.mock("sonner", () => ({
  toast: {
    warning: state.warning,
    message: state.message,
    success: state.success,
  },
}));

const chainFixture = (id: string, title: string, done: number, total: number) => ({
  id,
  title,
  claimed: false,
  steps: Array.from({ length: total }, (_, i) => ({ completed: i < done })),
});

describe("game screen alerts", () => {
  beforeEach(() => {
    state.characterId = "character-1";
    state.ready = true;
    state.needs = {
      hunger: 60,
      energy: 60,
      hygiene: 60,
      bladder: 60,
      fun: 60,
      social: 60,
    };
    state.chains = [];
    state.warning.mockClear();
    state.message.mockClear();
    state.success.mockClear();
  });

  it("uses the first synced needs and mission values as a silent baseline", () => {
    state.needs = { ...state.needs, hunger: 10 };
    state.chains = [chainFixture("mission-1", "First job", 5, 5)];

    renderHook(useGameScreenAlerts);

    expect(state.warning).not.toHaveBeenCalled();
    expect(state.success).not.toHaveBeenCalled();
    expect(state.message).not.toHaveBeenCalled();
  });

  it("pops up for mission progress and completion once each", () => {
    state.chains = [chainFixture("mission-1", "First job", 0, 5)];
    const { rerender } = renderHook(useGameScreenAlerts);

    state.chains = [chainFixture("mission-1", "First job", 1, 5)];
    rerender();
    expect(state.message).toHaveBeenCalledExactlyOnceWith("First job: 1/5");

    state.chains = [chainFixture("mission-1", "First job", 5, 5)];
    rerender();
    expect(state.success).toHaveBeenCalledExactlyOnceWith("Mission complete: First job");
    rerender();
    expect(state.success).toHaveBeenCalledExactlyOnceWith("Mission complete: First job");
  });

  it("alerts only when needs enter critical and alerts again after recovery", () => {
    state.needs = { ...state.needs, hunger: 16 };
    const { rerender } = renderHook(useGameScreenAlerts);

    state.needs = { ...state.needs, hunger: 15 };
    rerender();
    expect(state.warning).toHaveBeenCalledExactlyOnceWith("Critical needs: Hunger");

    state.needs = { ...state.needs, hunger: 20 };
    rerender();
    state.needs = { ...state.needs, hunger: 14 };
    rerender();
    expect(state.warning).toHaveBeenCalledTimes(2);
  });

  it("groups needs that become critical in the same simulation update", () => {
    const { rerender } = renderHook(useGameScreenAlerts);

    state.needs = { ...state.needs, hunger: 15, energy: 15 };
    rerender();

    expect(state.warning).toHaveBeenCalledExactlyOnceWith("Critical needs: Hunger, Energy");
  });
});
