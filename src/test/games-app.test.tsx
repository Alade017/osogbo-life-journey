import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { GamesApp } from "@/components/game/mini-games/GamesApp";

describe("GamesApp", () => {
  afterEach(() => cleanup());

  it("shows featured games and a complete list including multiplayer stake tables", () => {
    render(<GamesApp />);

    expect(screen.getByRole("heading", { name: "Featured games" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "All games" })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Whot/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /Ludo/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole("button", { name: /Draughts/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Stake tables/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Tic-Tac-Toe/i })).toBeInTheDocument();
  });
});
