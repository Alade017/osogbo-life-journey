import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const handlers: Record<string, (payload: unknown) => void> = {};
  const room = {
    onMessage: vi.fn((type: string, handler: (payload: unknown) => void) => {
      handlers[type] = handler;
    }),
    onLeave: vi.fn(),
    send: vi.fn(),
    leave: vi.fn(),
  };
  return {
    handlers,
    room,
    joinFootballRoom: vi.fn(),
  };
});

vi.mock("@/lib/multiplayer-service", () => ({
  joinFootballRoom: mocks.joinFootballRoom,
}));

import { FootballMatchGame } from "@/components/game/FootballMatchGame";

const activeMatch = {
  status: "IN_PROGRESS" as const,
  players: [
    { playerId: "character-a", name: "Ada", connected: true },
    { playerId: "character-b", name: "Bola", connected: true },
  ],
  shooterId: "character-a",
  keeperId: "character-b",
  turn: 0,
  regulationTurns: 10,
  goals: { "character-a": 0, "character-b": 0 },
  pendingChoices: 0,
  shooterChosen: false,
  keeperChosen: false,
  lastPlay: null,
  winnerId: null,
  suddenDeath: false,
};

describe("FootballMatchGame", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(mocks.handlers)) delete mocks.handlers[key];
    mocks.joinFootballRoom.mockResolvedValue(mocks.room as never);
  });

  it("does not enter matchmaking until the player explicitly requests it", () => {
    render(
      <FootballMatchGame
        locationId="sports-ground-id"
        characterId="character-a"
        enabled
      />,
    );

    expect(screen.getByRole("button", { name: "Find an opponent" })).toBeInTheDocument();
    expect(mocks.joinFootballRoom).not.toHaveBeenCalled();
  });

  it("joins the room, requests state and sends the player's lane choice", async () => {
    render(
      <FootballMatchGame
        locationId="sports-ground-id"
        characterId="character-a"
        enabled
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Find an opponent" }));
    await waitFor(() => expect(mocks.joinFootballRoom).toHaveBeenCalledWith("sports-ground-id"));
    expect(mocks.room.send).toHaveBeenCalledWith("REQUEST_STATE");

    act(() => mocks.handlers["STATE"]?.(activeMatch));
    expect(screen.getByText("You are taking the shot")).toBeInTheDocument();
    expect(screen.getByText("Ada")).toBeInTheDocument();
    expect(screen.getByText("Bola")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Left" }));
    expect(mocks.room.send).toHaveBeenLastCalledWith("CHOOSE_LANE", { lane: "left" });
  });

  it("requires a fresh opt-in after the player leaves and returns to the ground", async () => {
    const { rerender } = render(
      <FootballMatchGame
        locationId="sports-ground-id"
        characterId="character-a"
        enabled
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Find an opponent" }));
    await waitFor(() => expect(mocks.joinFootballRoom).toHaveBeenCalledTimes(1));

    rerender(
      <FootballMatchGame
        locationId="sports-ground-id"
        characterId="character-a"
        enabled={false}
      />,
    );
    expect(mocks.room.leave).toHaveBeenCalledOnce();

    rerender(
      <FootballMatchGame
        locationId="sports-ground-id"
        characterId="character-a"
        enabled
      />,
    );
    expect(screen.getByRole("button", { name: "Find an opponent" })).toBeInTheDocument();
    expect(mocks.joinFootballRoom).toHaveBeenCalledTimes(1);
  });

  it("does not offer matchmaking away from the sports ground", () => {
    render(
      <FootballMatchGame
        locationId="sports-ground-id"
        characterId="character-a"
        enabled={false}
      />,
    );

    expect(
      screen.getByText("Travel to the Community Sports Ground to enter online matchmaking."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Find an opponent" })).not.toBeInTheDocument();
    expect(mocks.joinFootballRoom).not.toHaveBeenCalled();
  });
});
