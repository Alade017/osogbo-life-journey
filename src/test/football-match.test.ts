import { describe, expect, it } from "vitest";
import { FootballMatch } from "@/lib/mini-games/football-match";

function setup() {
  const match = new FootballMatch();
  expect(match.join("alice", "Ada").ok).toBe(true);
  expect(match.join("bob", "Bola").ok).toBe(true);
  return match;
}

function playTurn(
  match: FootballMatch,
  shot: "left" | "centre" | "right",
  save: "left" | "centre" | "right",
) {
  const before = match.view();
  const shooter = before.shooterId!;
  const keeper = before.keeperId!;
  expect(match.choose(shooter, shot).ok).toBe(true);
  expect(match.view().pendingChoices).toBe(1);
  expect(match.choose(keeper, save).ok).toBe(true);
}

describe("FootballMatch", () => {
  it("waits for a second player and starts a two-player match", () => {
    const match = new FootballMatch();
    expect(match.join("alice", "Ada").ok).toBe(true);
    expect(match.view().status).toBe("WAITING");
    expect(match.join("bob", "Bola").ok).toBe(true);
    expect(match.view()).toMatchObject({
      status: "IN_PROGRESS",
      shooterId: "alice",
      keeperId: "bob",
      goals: { alice: 0, bob: 0 },
    });
    expect(match.join("alice", "Ada")).toEqual({ ok: false, error: "ALREADY_JOINED" });
    expect(match.view().players.map((player) => player.playerId)).toEqual(["alice", "bob"]);
    expect(match.join("cara", "Cara")).toEqual({ ok: false, error: "ALREADY_STARTED" });
  });

  it("does not reveal or resolve a shot until both shooter and keeper choose", () => {
    const match = setup();
    const before = match.view();
    expect(match.choose("alice", "left").ok).toBe(true);
    expect(match.view()).toMatchObject({
      turn: before.turn,
      pendingChoices: 1,
      lastPlay: null,
      goals: { alice: 0, bob: 0 },
    });
    expect(match.choose("bob", "centre").ok).toBe(true);
    expect(match.view()).toMatchObject({
      turn: 1,
      pendingChoices: 0,
      lastPlay: { outcome: "GOAL", shotLane: "left", saveLane: "centre" },
      goals: { alice: 1, bob: 0 },
      shooterId: "bob",
      keeperId: "alice",
    });
  });

  it("rejects duplicate, invalid and outsider choices without changing the match", () => {
    const match = setup();
    expect(match.choose("alice", "left").ok).toBe(true);
    const before = match.view();
    expect(match.choose("alice", "right")).toEqual({ ok: false, error: "ALREADY_CHOSE" });
    expect(match.choose("bob", "top")).toEqual({ ok: false, error: "INVALID_LANE" });
    expect(match.choose("outsider", "right")).toEqual({ ok: false, error: "NOT_A_PLAYER" });
    expect(match.view()).toEqual(before);
  });

  it("counts a save when the keeper chooses the same lane as the shot", () => {
    const match = setup();
    playTurn(match, "centre", "centre");
    expect(match.view()).toMatchObject({
      lastPlay: { outcome: "SAVED" },
      goals: { alice: 0, bob: 0 },
    });
  });

  it("finishes after five shots each and declares the higher scorer", () => {
    const match = setup();
    for (let index = 0; index < 10; index += 1) {
      const shooter = match.view().shooterId!;
      const keeper = match.view().keeperId!;
      const goal = index === 0 || index === 1 || index === 2;
      expect(match.choose(shooter, goal ? "left" : "centre").ok).toBe(true);
      expect(match.choose(keeper, goal ? "right" : "centre").ok).toBe(true);
    }
    expect(match.view()).toMatchObject({
      status: "FINISHED",
      goals: { alice: 2, bob: 1 },
      winnerId: "alice",
    });
  });

  it("continues a tied match into sudden death until a complete pair breaks the tie", () => {
    const match = setup();
    for (let index = 0; index < 10; index += 1) playTurn(match, "left", "left");
    expect(match.view()).toMatchObject({
      status: "IN_PROGRESS",
      suddenDeath: true,
      turn: 10,
    });
    playTurn(match, "left", "right");
    playTurn(match, "left", "left");
    expect(match.view()).toMatchObject({
      status: "FINISHED",
      suddenDeath: true,
      winnerId: "alice",
      goals: { alice: 1, bob: 0 },
    });
    expect(match.choose("alice", "left")).toEqual({ ok: false, error: "ROOM_NOT_ACTIVE" });
  });

  it("allows only an existing player to reconnect", () => {
    const match = setup();
    match.disconnect("bob");
    expect(
      match.view().players.find((player) => player.playerId === "bob")?.connected,
    ).toBe(false);
    expect(match.choose("bob", "left")).toEqual({
      ok: false,
      error: "PLAYER_DISCONNECTED",
    });
    expect(match.reconnect("bob").ok).toBe(true);
    expect(match.choose("alice", "left").ok).toBe(true);
    expect(match.choose("bob", "right").ok).toBe(true);
    expect(match.reconnect("outsider")).toEqual({ ok: false, error: "NOT_A_PLAYER" });
  });

  it("frees a waiting seat or awards an active match to the remaining player on exit", () => {
    const waiting = new FootballMatch();
    waiting.join("alice", "Ada");
    waiting.leave("alice");
    expect(waiting.view()).toMatchObject({ status: "WAITING", players: [], goals: {} });
    expect(waiting.join("bob", "Bola").ok).toBe(true);

    const active = setup();
    active.leave("bob");
    expect(active.view()).toMatchObject({ status: "FINISHED", winnerId: "alice" });
  });
});
