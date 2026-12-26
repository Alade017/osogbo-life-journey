import { describe, expect, it } from "vitest";
import type { Card } from "@/lib/mini-games/solitaire";
import {
  canMoveFreeCellToTableau,
  canMoveSpiderSequence,
  createFreeCell,
  createSpider,
  dealSpiderRow,
  hasWonFreeCell,
  hasWonSpider,
  moveFreeCellCard,
  moveSpiderSequence,
} from "@/lib/mini-games/solitaire-variants";
import type { FreeCellState, SpiderState } from "@/lib/mini-games/solitaire-variants";

function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

const card = (suit: Card["suit"], rank: number, id = `${suit}-${rank}`): Card => ({
  id,
  suit,
  rank,
  faceUp: true,
});

function emptySpider(): SpiderState {
  return {
    stock: [],
    tableau: Array.from({ length: 10 }, () => []),
    completedRuns: 0,
    moves: 0,
  };
}

function emptyFreeCell(): FreeCellState {
  return {
    tableau: Array.from({ length: 8 }, () => []),
    freeCells: [null, null, null, null],
    foundations: { clubs: [], diamonds: [], hearts: [], spades: [] },
    moves: 0,
  };
}

describe("Spider Solitaire", () => {
  it("deals 104 unique cards across ten columns and a 50-card stock", () => {
    const state = createSpider(seeded(31));
    const cards = [...state.stock, ...state.tableau.flat()];
    expect(cards).toHaveLength(104);
    expect(new Set(cards.map((item) => item.id)).size).toBe(104);
    expect(state.tableau.map((pile) => pile.length)).toEqual([6, 6, 6, 6, 5, 5, 5, 5, 5, 5]);
    expect(state.tableau.every((pile) => pile.filter((item) => item.faceUp).length === 1)).toBe(
      true,
    );
    expect(state.stock).toHaveLength(50);
  });

  it("allows only face-up descending sequences", () => {
    expect(canMoveSpiderSequence([card("spades", 9), card("spades", 8)])).toBe(true);
    expect(canMoveSpiderSequence([card("spades", 9), card("spades", 7)])).toBe(false);
    expect(
      canMoveSpiderSequence([card("spades", 9), { ...card("spades", 8), faceUp: false }]),
    ).toBe(false);
  });

  it("deals one card to each of ten non-empty columns", () => {
    const state = createSpider(seeded(8));
    const next = dealSpiderRow(state);
    expect(next.stock).toHaveLength(40);
    expect(
      next.tableau.every((pile, index) => pile.length === state.tableau[index]!.length + 1),
    ).toBe(true);
    expect(next.tableau.every((pile) => pile[pile.length - 1]?.faceUp)).toBe(true);
    expect(next.moves).toBe(1);
  });

  it("does not deal a row while any tableau column is empty", () => {
    const state = {
      ...createSpider(seeded(5)),
      tableau: [[], ...createSpider(seeded(5)).tableau.slice(1)],
    };
    expect(dealSpiderRow(state)).toBe(state);
  });

  it("clears a completed run created by dealing from the stock", () => {
    const tableau = Array.from({ length: 10 }, (_, column) => [
      card("spades", 3, `base-${column}`),
    ]);
    tableau[0] = Array.from({ length: 12 }, (_, index) =>
      card("spades", 13 - index, `sequence-${index}`),
    );
    const stock = [
      card("spades", 1, "last-ace"),
      ...Array.from({ length: 9 }, (_, index) => card("spades", index + 2, `stock-${index}`)),
    ];
    const state = { ...emptySpider(), stock, tableau };
    const next = dealSpiderRow(state);
    expect(next.tableau[0]).toHaveLength(0);
    expect(next.completedRuns).toBe(1);
  });

  it("moves a valid descending run and reveals the newly exposed card", () => {
    const state = {
      ...emptySpider(),
      tableau: [
        [{ ...card("spades", 4, "hidden"), faceUp: false }, card("spades", 8), card("spades", 7)],
        [card("spades", 9)],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
        [],
      ],
    };
    const next = moveSpiderSequence(state, { column: 0, index: 1 }, 1);
    expect(next.tableau[0]).toHaveLength(1);
    expect(next.tableau[0]?.[0]?.faceUp).toBe(true);
    expect(next.tableau[1]?.map((item) => item.rank)).toEqual([9, 8, 7]);
    expect(next.moves).toBe(1);
  });

  it("removes a completed King-to-Ace run and detects all eight runs", () => {
    const run = Array.from({ length: 13 }, (_, index) =>
      card("spades", 13 - index, `run-${index}`),
    );
    const state = {
      ...emptySpider(),
      completedRuns: 7,
      tableau: [run.slice(0, 12), [run[12]!], [], [], [], [], [], [], [], []],
    };
    const next = moveSpiderSequence(state, { column: 1, index: 0 }, 0);
    expect(next.tableau[0]).toHaveLength(0);
    expect(next.completedRuns).toBe(8);
    expect(hasWonSpider(next)).toBe(true);
  });
});

describe("FreeCell Solitaire", () => {
  it("deals a unique 52-card face-up deck into eight columns", () => {
    const state = createFreeCell(seeded(42));
    const cards = state.tableau.flat();
    expect(cards).toHaveLength(52);
    expect(new Set(cards.map((item) => item.id)).size).toBe(52);
    expect(state.tableau.map((pile) => pile.length)).toEqual([7, 7, 7, 7, 6, 6, 6, 6]);
    expect(cards.every((item) => item.faceUp)).toBe(true);
    expect(state.freeCells).toEqual([null, null, null, null]);
  });

  it("requires descending alternating colours and permits any card in an empty column", () => {
    expect(canMoveFreeCellToTableau(card("clubs", 7), card("hearts", 8))).toBe(true);
    expect(canMoveFreeCellToTableau(card("spades", 7), card("clubs", 8))).toBe(false);
    expect(canMoveFreeCellToTableau(card("diamonds", 9), undefined)).toBe(true);
  });

  it("moves a card from a tableau column to an available free cell", () => {
    const ace = card("hearts", 1);
    const state = { ...emptyFreeCell(), tableau: [[ace], [], [], [], [], [], [], []] };
    const next = moveFreeCellCard(
      state,
      { type: "tableau", column: 0 },
      { type: "freecell", cell: 2 },
    );
    expect(next.tableau[0]).toHaveLength(0);
    expect(next.freeCells[2]).toEqual(ace);
    expect(next.moves).toBe(1);
  });

  it("builds a foundation from Ace upward in the matching suit", () => {
    const ace = card("hearts", 1);
    const two = card("hearts", 2);
    const state = { ...emptyFreeCell(), tableau: [[ace], [two], [], [], [], [], [], []] };
    const first = moveFreeCellCard(
      state,
      { type: "tableau", column: 0 },
      { type: "foundation", suit: "hearts" },
    );
    const second = moveFreeCellCard(
      first,
      { type: "tableau", column: 1 },
      { type: "foundation", suit: "hearts" },
    );
    expect(second.foundations.hearts).toEqual([ace, two]);
    expect(second.moves).toBe(2);
  });

  it("rejects an occupied free cell and illegal tableau moves without mutating state", () => {
    const ace = card("hearts", 1);
    const seven = card("clubs", 7);
    const state = {
      ...emptyFreeCell(),
      freeCells: [ace, null, null, null],
      tableau: [[seven], [card("spades", 5)], [], [], [], [], [], []],
    };
    expect(
      moveFreeCellCard(state, { type: "tableau", column: 0 }, { type: "freecell", cell: 0 }),
    ).toBe(state);
    expect(
      moveFreeCellCard(state, { type: "tableau", column: 0 }, { type: "tableau", column: 1 }),
    ).toBe(state);
    expect(state.tableau[0]).toEqual([seven]);
  });

  it("recognises a win only when all four foundations contain thirteen cards", () => {
    expect(hasWonFreeCell(emptyFreeCell())).toBe(false);
    const foundations = Object.fromEntries(
      (["clubs", "diamonds", "hearts", "spades"] as const).map((suit) => [
        suit,
        Array.from({ length: 13 }, (_, index) => card(suit, index + 1)),
      ]),
    ) as FreeCellState["foundations"];
    expect(hasWonFreeCell({ ...emptyFreeCell(), foundations })).toBe(true);
  });
});
