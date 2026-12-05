import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GamesApp } from "@/components/game/mini-games/GamesApp";

vi.mock("@/components/game/mini-games/StakeTables", () => ({
  StakeTables: () => <p>Stake tables (mocked)</p>,
}));

// Some boards measure their size with ResizeObserver, which jsdom does not provide.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

describe("games hub and boards", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("lists the games as illustrated tiles", () => {
    render(<GamesApp />);
    const list = screen.getByRole("list");
    expect(within(list).getAllByRole("button")).toHaveLength(6);
    expect(screen.getByRole("button", { name: /^Tic-Tac-Toe/ })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Whot/ }).length).toBeGreaterThan(0);
  });

  it("shows rules that match each solo game's mechanics", () => {
    const games = [
      { name: /^Tic-Tac-Toe/, rule: /Make a line of three/ },
      { name: /Draughts/, rule: /Captures are mandatory/ },
      { name: /Ludo/, rule: /Roll two dice/ },
      { name: /Whot/, rule: /active shape or the top card number/ },
      { name: /Solitaire/, rule: /Build four foundations from Ace to King/ },
    ];

    for (const game of games) {
      const view = render(<GamesApp />);
      fireEvent.click(screen.getAllByRole("button", { name: game.name })[0]!);
      const rules = screen.getByText("How to play");
      fireEvent.click(rules);
      expect(screen.getByText(game.rule)).toBeInTheDocument();
      view.unmount();
    }
  });

  it("deals a playable Klondike table and draws from the stock", () => {
    render(<GamesApp />);
    fireEvent.click(screen.getAllByRole("button", { name: /Solitaire/ })[0]!);
    fireEvent.click(screen.getByRole("button", { name: /Play Klondike/ }));
    expect(screen.getByRole("region", { name: "Klondike Solitaire" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Draw from stock, 24 cards remaining" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Draw from stock, 24 cards remaining" }));
    expect(
      screen.getByRole("button", { name: "Draw from stock, 23 cards remaining" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Moves 1/)).toBeInTheDocument();
  });

  it("can undo a Solitaire stock draw", () => {
    render(<GamesApp />);
    fireEvent.click(screen.getAllByRole("button", { name: /Solitaire/ })[0]!);
    fireEvent.click(screen.getByRole("button", { name: /Play Klondike/ }));
    fireEvent.click(screen.getByRole("button", { name: "Draw from stock, 24 cards remaining" }));
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(
      screen.getByRole("button", { name: "Draw from stock, 24 cards remaining" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Moves 0/)).toBeInTheDocument();
  });

  it("offers three Solitaire variants with distinct playable boards", () => {
    render(<GamesApp />);
    fireEvent.click(screen.getAllByRole("button", { name: /Solitaire/ })[0]!);
    expect(screen.getByRole("button", { name: /Play Klondike/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Play Spider/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Play FreeCell/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Play Spider/ }));
    expect(screen.getByRole("region", { name: "Spider Solitaire" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Deal one card to each column, 50 cards remaining/ }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Solitaire games/ }));
    fireEvent.click(screen.getByRole("button", { name: /Play FreeCell/ }));
    expect(screen.getByRole("region", { name: "FreeCell Solitaire" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Free cells" })).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "FreeCell eight-column tableau" }),
    ).toBeInTheDocument();
  });

  it("can undo a Spider stock deal", () => {
    render(<GamesApp />);
    fireEvent.click(screen.getAllByRole("button", { name: /Solitaire/ })[0]!);
    fireEvent.click(screen.getByRole("button", { name: /Play Spider/ }));
    fireEvent.click(
      screen.getByRole("button", { name: /Deal one card to each column, 50 cards remaining/ }),
    );
    expect(
      screen.getByRole("button", { name: /Deal one card to each column, 40 cards remaining/ }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(
      screen.getByRole("button", { name: /Deal one card to each column, 50 cards remaining/ }),
    ).toBeInTheDocument();
  });

  it("moves a FreeCell tableau card into an empty free cell", () => {
    render(<GamesApp />);
    fireEvent.click(screen.getAllByRole("button", { name: /Solitaire/ })[0]!);
    fireEvent.click(screen.getByRole("button", { name: /Play FreeCell/ }));
    fireEvent.click(screen.getByRole("button", { name: /column 1$/ }));
    fireEvent.click(screen.getByRole("button", { name: "Empty free cell 1" }));
    expect(screen.getByRole("button", { name: /Free cell 1,/ })).toBeInTheDocument();
    expect(screen.getByText(/Moves 1/)).toBeInTheDocument();
  });

  it("draws a mark on the tic-tac-toe square the player taps", () => {
    vi.useFakeTimers();
    const { container } = render(<GamesApp />);
    fireEvent.click(screen.getAllByRole("button", { name: /^Tic-Tac-Toe/ })[0]!);
    const board = screen.getByRole("group", { name: "Tic-Tac-Toe board" });
    const squares = within(board).getAllByRole("button");
    expect(squares).toHaveLength(9);
    expect(container.querySelectorAll(".mg-mark")).toHaveLength(0);
    fireEvent.click(squares[0]!);
    expect(container.querySelector(".mg-mark-X")).toBeInTheDocument();
    expect(squares[0]).toBeDisabled();
  });

  it("shows the Whot hand as card faces with labels", async () => {
    const { container } = render(<GamesApp />);
    fireEvent.click(screen.getAllByRole("button", { name: /^Whot/ })[0]!);
    // The table shuffles for a moment before the hand is dealt onto the screen.
    const hand = await screen.findByRole("group", { name: "Your hand" }, { timeout: 3000 });
    const cards = within(hand).getAllByRole("button");
    expect(cards).toHaveLength(6);
    for (const card of cards) {
      expect(card.getAttribute("aria-label")).toMatch(
        /Whot card|\d+ (circle|triangle|cross|square|star)/,
      );
    }
    expect(container.querySelectorAll(".mg-card-art").length).toBeGreaterThanOrEqual(7);
    expect(screen.getByText(/Your turn|The computer is playing/)).toBeInTheDocument();
  });
});
