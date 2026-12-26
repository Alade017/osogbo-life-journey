import { describe, expect, it } from "vitest";
import {
  SUITS,
  canMoveToFoundation,
  canMoveToTableau,
  createSolitaire,
  drawSolitaireCard,
  hasWonSolitaire,
  moveSolitaireCard,
  type Card,
  type SolitaireState,
} from "@/lib/mini-games/solitaire";

function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

function emptyState(): SolitaireState {
  return {
    stock: [],
    waste: [],
    foundations: { clubs: [], diamonds: [], hearts: [], spades: [] },
    tableau: Array.from({ length: 7 }, () => []),
    moves: 0,
  };
}

const card = (suit: Card["suit"], rank: number, faceUp = true): Card => ({
  id: `${suit}-${rank}`,
  suit,
  rank,
  faceUp,
});

describe("Klondike Solitaire engine", () => {
  it("deals a complete unique 52-card deck into stock and seven columns", () => {
    const state = createSolitaire(seeded(17));
    const all = [...state.stock, ...state.tableau.flat()];
    expect(all).toHaveLength(52);
    expect(new Set(all.map((item) => item.id)).size).toBe(52);
    expect(state.tableau.map((pile) => pile.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(state.tableau.map((pile) => pile.filter((item) => item.faceUp).length)).toEqual([
      1, 1, 1, 1, 1, 1, 1,
    ]);
    expect(state.stock).toHaveLength(24);
    expect(state.waste).toHaveLength(0);
  });

  it("draws one card and turns the stock card face up", () => {
    const initial = createSolitaire(seeded(4));
    const next = drawSolitaireCard(initial);
    expect(next.stock).toHaveLength(23);
    expect(next.waste).toHaveLength(1);
    expect(next.waste[0]?.faceUp).toBe(true);
    expect(next.moves).toBe(1);
    expect(initial.waste).toHaveLength(0);
  });

  it("recycles the waste in the correct order after the stock is empty", () => {
    const first = card("clubs", 2, true);
    const second = card("hearts", 9, true);
    const state = { ...emptyState(), waste: [first, second] };
    const recycled = drawSolitaireCard(state);
    expect(recycled.waste).toHaveLength(0);
    expect(recycled.stock.map((item) => item.id)).toEqual([second.id, first.id]);
    const next = drawSolitaireCard(recycled);
    expect(next.waste[0]?.id).toBe(first.id);
    expect(next.stock).toHaveLength(1);
  });

  it("requires descending alternating-colour tableau moves and a king on an empty column", () => {
    expect(canMoveToTableau(card("clubs", 7), card("hearts", 8))).toBe(true);
    expect(canMoveToTableau(card("spades", 7), card("clubs", 8))).toBe(false);
    expect(canMoveToTableau(card("diamonds", 9), card("clubs", 8))).toBe(false);
    expect(canMoveToTableau(card("spades", 13), undefined)).toBe(true);
    expect(canMoveToTableau(card("hearts", 12), undefined)).toBe(false);
  });

  it("moves an alternating descending face-up sequence between columns", () => {
    const state = {
      ...emptyState(),
      tableau: [
        [card("clubs", 9, false), card("clubs", 7), card("hearts", 6), card("clubs", 5)],
        [card("hearts", 8)],
        [],
        [],
        [],
        [],
        [],
      ],
    };
    const moved = moveSolitaireCard(
      state,
      { type: "tableau", column: 0, index: 1 },
      { type: "tableau", column: 1 },
    );
    expect(moved.tableau[0]?.map((item) => item.rank)).toEqual([9]);
    expect(moved.tableau[0]?.[0]?.faceUp).toBe(true);
    expect(moved.tableau[1]?.map((item) => item.rank)).toEqual([8, 7, 6, 5]);
    expect(moved.moves).toBe(1);
  });

  it("rejects a malformed face-up sequence even when its first card fits", () => {
    const state = {
      ...emptyState(),
      tableau: [
        [card("clubs", 9, false), card("hearts", 9), card("diamonds", 8)],
        [card("spades", 10)],
        [],
        [],
        [],
        [],
        [],
      ],
    };
    expect(
      moveSolitaireCard(
        state,
        { type: "tableau", column: 0, index: 1 },
        { type: "tableau", column: 1 },
      ),
    ).toBe(state);
  });

  it("flips the newly exposed tableau card after moving its face-up top card", () => {
    const state = {
      ...emptyState(),
      tableau: [
        [card("clubs", 4, false), card("hearts", 3)],
        [card("spades", 4)],
        [],
        [],
        [],
        [],
        [],
      ],
    };
    const moved = moveSolitaireCard(
      state,
      { type: "tableau", column: 0, index: 1 },
      { type: "tableau", column: 1 },
    );
    expect(moved.tableau[0]?.[0]?.faceUp).toBe(true);
  });

  it("only builds a same-suit foundation from ace upward", () => {
    expect(canMoveToFoundation(card("hearts", 1), [], "hearts")).toBe(true);
    expect(canMoveToFoundation(card("hearts", 2), [card("hearts", 1)], "hearts")).toBe(true);
    expect(canMoveToFoundation(card("clubs", 2), [card("hearts", 1)], "hearts")).toBe(false);
    expect(canMoveToFoundation(card("spades", 3), [card("spades", 1)], "spades")).toBe(false);
  });

  it("rejects illegal moves without changing the original state", () => {
    const state = {
      ...emptyState(),
      waste: [card("clubs", 6)],
      tableau: [[card("hearts", 8)], [], [], [], [], [], []],
    };
    expect(moveSolitaireCard(state, { type: "waste" }, { type: "tableau", column: 0 })).toBe(state);
    expect(state.waste).toHaveLength(1);
  });

  it("moves a waste ace to its matching empty foundation", () => {
    const ace = card("hearts", 1);
    const state = { ...emptyState(), waste: [ace] };
    const moved = moveSolitaireCard(
      state,
      { type: "waste" },
      { type: "foundation", suit: "hearts" },
    );
    expect(moved.waste).toHaveLength(0);
    expect(moved.foundations.hearts).toEqual([ace]);
    expect(moved.moves).toBe(1);
  });

  it("does not allow a foundation card to move back to the same foundation", () => {
    const ace = card("clubs", 1);
    const state = { ...emptyState(), foundations: { ...emptyState().foundations, clubs: [ace] } };
    expect(
      moveSolitaireCard(
        state,
        { type: "foundation", suit: "clubs" },
        { type: "foundation", suit: "clubs" },
      ),
    ).toBe(state);
  });

  it("detects a win only when all four foundations contain thirteen cards", () => {
    const state = emptyState();
    expect(hasWonSolitaire(state)).toBe(false);
    const full = Object.fromEntries(
      SUITS.map((suit) => [suit, Array.from({ length: 13 }, (_, index) => card(suit, index + 1))]),
    ) as SolitaireState["foundations"];
    expect(hasWonSolitaire({ ...state, foundations: full })).toBe(true);
  });
});
