import { RANKS_PER_SUIT, SUITS, type Card, type Suit } from "@/lib/mini-games/solitaire";

export const SPIDER_COLUMNS = 10;
export const SPIDER_DECK_COPIES = 8;
export const SPIDER_DECK_SIZE = RANKS_PER_SUIT * SPIDER_DECK_COPIES;
export const SPIDER_COMPLETED_RUNS = SPIDER_DECK_COPIES;
export const SPIDER_SIX_CARD_COLUMNS = 4;
export const FREECELL_COLUMNS = 8;
export const FREECELL_FREE_CELLS = 4;

const RED_SUITS = new Set<Suit>(["hearts", "diamonds"]);
const isRed = (suit: Suit) => RED_SUITS.has(suit);

function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const current = result[index] as T;
    const replacement = result[swap] as T;
    result[index] = replacement;
    result[swap] = current;
  }
  return result;
}

function standardDeck(random: () => number): Card[] {
  return shuffle(
    SUITS.flatMap((suit) =>
      Array.from({ length: RANKS_PER_SUIT }, (_, index) => ({
        id: `${suit}-${index + 1}`,
        suit,
        rank: index + 1,
        faceUp: true,
      })),
    ),
    random,
  );
}

export type SpiderState = {
  stock: Card[];
  tableau: Card[][];
  completedRuns: number;
  moves: number;
};

export type SpiderSource = { column: number; index: number };

export function createSpider(random: () => number = Math.random): SpiderState {
  const deck = shuffle(
    Array.from({ length: SPIDER_DECK_SIZE }, (_, index) => ({
      id: `spider-${index}`,
      suit: "spades" as const,
      rank: (index % RANKS_PER_SUIT) + 1,
      faceUp: false,
    })),
    random,
  );
  const tableau: Card[][] = Array.from({ length: SPIDER_COLUMNS }, () => []);
  let cursor = 0;
  tableau.forEach((pile, column) => {
    const count = column < SPIDER_SIX_CARD_COLUMNS ? 6 : 5;
    for (let row = 0; row < count; row += 1) {
      const card = deck[cursor++];
      if (card) pile.push({ ...card, faceUp: row === count - 1 });
    }
  });
  return { stock: deck.slice(cursor), tableau, completedRuns: 0, moves: 0 };
}

export function canMoveSpiderSequence(cards: readonly Card[]): boolean {
  return (
    cards.length > 0 &&
    cards.every(
      (card, index) => card.faceUp && (index === 0 || cards[index - 1]?.rank === card.rank + 1),
    )
  );
}

function removeSpiderRuns(tableau: Card[][], initialRuns: number): number {
  let completedRuns = initialRuns;
  for (const pile of tableau) {
    while (pile.length >= RANKS_PER_SUIT) {
      const run = pile.slice(-RANKS_PER_SUIT);
      const isKingToAce = run.every(
        (card, index) => card.faceUp && card.rank === RANKS_PER_SUIT - index,
      );
      if (!isKingToAce) break;
      pile.splice(-RANKS_PER_SUIT);
      completedRuns += 1;
      const exposed = pile[pile.length - 1];
      if (exposed && !exposed.faceUp) {
        pile[pile.length - 1] = { ...exposed, faceUp: true };
      }
    }
  }
  return completedRuns;
}

export function dealSpiderRow(state: SpiderState): SpiderState {
  if (state.stock.length < SPIDER_COLUMNS || state.tableau.some((pile) => pile.length === 0))
    return state;
  const tableau = state.tableau.map((pile, index) => {
    const card = state.stock[index];
    return card ? [...pile, { ...card, faceUp: true }] : [...pile];
  });
  const completedRuns = removeSpiderRuns(tableau, state.completedRuns);
  return {
    ...state,
    stock: state.stock.slice(SPIDER_COLUMNS),
    tableau,
    completedRuns,
    moves: state.moves + 1,
  };
}

export function moveSpiderSequence(
  state: SpiderState,
  source: SpiderSource,
  destinationColumn: number,
): SpiderState {
  if (
    !Number.isInteger(source.column) ||
    !Number.isInteger(source.index) ||
    !Number.isInteger(destinationColumn) ||
    source.column < 0 ||
    source.column >= state.tableau.length ||
    destinationColumn < 0 ||
    destinationColumn >= state.tableau.length ||
    source.column === destinationColumn
  )
    return state;

  const sourcePile = state.tableau[source.column];
  const targetPile = state.tableau[destinationColumn];
  if (!sourcePile || !targetPile || source.index < 0 || source.index >= sourcePile.length)
    return state;
  const moving = sourcePile.slice(source.index);
  if (!canMoveSpiderSequence(moving)) return state;
  const first = moving[0];
  const target = targetPile[targetPile.length - 1];
  if (!first || (target && (!target.faceUp || target.rank !== first.rank + 1))) return state;

  const tableau = state.tableau.map((pile) => [...pile]);
  tableau[source.column] = sourcePile.slice(0, source.index);
  const remainingSource = tableau[source.column];
  const exposed = remainingSource?.[remainingSource.length - 1];
  if (remainingSource && exposed && !exposed.faceUp) {
    remainingSource[remainingSource.length - 1] = { ...exposed, faceUp: true };
  }
  tableau[destinationColumn] = [...targetPile, ...moving];

  const completedRuns = removeSpiderRuns(tableau, state.completedRuns);
  return { ...state, tableau, completedRuns, moves: state.moves + 1 };
}

export function hasWonSpider(state: SpiderState): boolean {
  return state.completedRuns === SPIDER_COMPLETED_RUNS;
}

export type FreeCellSource =
  | { type: "tableau"; column: number }
  | { type: "freecell"; cell: number }
  | { type: "foundation"; suit: Suit };
export type FreeCellDestination =
  | { type: "tableau"; column: number }
  | { type: "freecell"; cell: number }
  | { type: "foundation"; suit: Suit };
export type FreeCellState = {
  tableau: Card[][];
  freeCells: (Card | null)[];
  foundations: Record<Suit, Card[]>;
  moves: number;
};

const emptyFoundations = (): Record<Suit, Card[]> => ({
  clubs: [],
  diamonds: [],
  hearts: [],
  spades: [],
});

export function createFreeCell(random: () => number = Math.random): FreeCellState {
  const deck = standardDeck(random);
  const tableau: Card[][] = Array.from({ length: FREECELL_COLUMNS }, () => []);
  deck.forEach((card, index) => tableau[index % FREECELL_COLUMNS]?.push(card));
  return {
    tableau,
    freeCells: Array.from({ length: FREECELL_FREE_CELLS }, () => null),
    foundations: emptyFoundations(),
    moves: 0,
  };
}

export function canMoveFreeCellToTableau(card: Card, target: Card | undefined): boolean {
  if (!card.faceUp) return false;
  if (!target) return true;
  return target.faceUp && target.rank === card.rank + 1 && isRed(target.suit) !== isRed(card.suit);
}

export function moveFreeCellCard(
  state: FreeCellState,
  source: FreeCellSource,
  destination: FreeCellDestination,
): FreeCellState {
  if (
    source.type === destination.type &&
    ((source.type === "tableau" &&
      destination.type === "tableau" &&
      source.column === destination.column) ||
      (source.type === "freecell" &&
        destination.type === "freecell" &&
        source.cell === destination.cell) ||
      (source.type === "foundation" &&
        destination.type === "foundation" &&
        source.suit === destination.suit))
  )
    return state;

  const tableau = state.tableau.map((pile) => [...pile]);
  const freeCells = [...state.freeCells];
  const foundations = {
    clubs: [...state.foundations.clubs],
    diamonds: [...state.foundations.diamonds],
    hearts: [...state.foundations.hearts],
    spades: [...state.foundations.spades],
  };

  let card: Card | undefined;
  if (source.type === "tableau") {
    if (!Number.isInteger(source.column) || source.column < 0 || source.column >= tableau.length)
      return state;
    const pile = tableau[source.column];
    if (!pile) return state;
    card = pile[pile.length - 1];
    if (!card) return state;
    tableau[source.column] = pile.slice(0, -1);
  } else if (source.type === "freecell") {
    if (!Number.isInteger(source.cell) || source.cell < 0 || source.cell >= freeCells.length)
      return state;
    card = freeCells[source.cell] ?? undefined;
    if (!card) return state;
    freeCells[source.cell] = null;
  } else {
    const pile = foundations[source.suit];
    card = pile[pile.length - 1];
    if (!card) return state;
    foundations[source.suit] = pile.slice(0, -1);
  }

  if (!card) return state;
  if (destination.type === "tableau") {
    if (
      !Number.isInteger(destination.column) ||
      destination.column < 0 ||
      destination.column >= tableau.length
    )
      return state;
    const pile = tableau[destination.column];
    if (!pile) return state;
    const top = pile[pile.length - 1];
    if (!canMoveFreeCellToTableau(card, top)) return state;
    tableau[destination.column] = [...pile, card];
  } else if (destination.type === "freecell") {
    if (
      !Number.isInteger(destination.cell) ||
      destination.cell < 0 ||
      destination.cell >= freeCells.length ||
      freeCells[destination.cell]
    )
      return state;
    freeCells[destination.cell] = card;
  } else {
    const pile = foundations[destination.suit];
    const top = pile[pile.length - 1];
    if (card.suit !== destination.suit || (top ? card.rank !== top.rank + 1 : card.rank !== 1))
      return state;
    foundations[destination.suit] = [...pile, card];
  }

  return { tableau, freeCells, foundations, moves: state.moves + 1 };
}

export function hasWonFreeCell(state: FreeCellState): boolean {
  return SUITS.every((suit) => state.foundations[suit].length === RANKS_PER_SUIT);
}
