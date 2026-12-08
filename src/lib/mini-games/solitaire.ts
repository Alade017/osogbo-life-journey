export const SUITS = ["clubs", "diamonds", "hearts", "spades"] as const;
export type Suit = (typeof SUITS)[number];
export const RANKS_PER_SUIT = 13;
export const TABLEAU_COLUMNS = 7;
export const DECK_SIZE = SUITS.length * RANKS_PER_SUIT;
export type Card = { id: string; suit: Suit; rank: number; faceUp: boolean };
export type Foundation = Record<Suit, Card[]>;
export type SolitaireState = {
  stock: Card[];
  waste: Card[];
  foundations: Foundation;
  tableau: Card[][];
  moves: number;
};
export type SolitaireSource =
  | { type: "waste" }
  | { type: "foundation"; suit: Suit }
  | { type: "tableau"; column: number; index: number };
export type SolitaireDestination =
  { type: "foundation"; suit: Suit } | { type: "tableau"; column: number };

const isRed = (suit: Suit) => suit === "diamonds" || suit === "hearts";
const emptyFoundations = (): Foundation => ({ clubs: [], diamonds: [], hearts: [], spades: [] });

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

export function createSolitaire(random: () => number = Math.random): SolitaireState {
  const deck = shuffle(
    SUITS.flatMap((suit) =>
      Array.from({ length: RANKS_PER_SUIT }, (_, index) => ({
        id: `${suit}-${index + 1}`,
        suit,
        rank: index + 1,
        faceUp: false,
      })),
    ),
    random,
  );
  const tableau: Card[][] = [];
  let cursor = 0;
  for (let column = 0; column < TABLEAU_COLUMNS; column += 1) {
    const pile: Card[] = [];
    for (let row = 0; row <= column; row += 1) {
      const card = deck[cursor++];
      if (card) pile.push({ ...card, faceUp: row === column });
    }
    tableau.push(pile);
  }
  return {
    stock: deck.slice(cursor),
    waste: [],
    foundations: emptyFoundations(),
    tableau,
    moves: 0,
  };
}

export function canMoveToTableau(card: Card, target: Card | undefined): boolean {
  if (!card.faceUp) return false;
  if (!target) return card.rank === 13;
  return target.faceUp && target.rank === card.rank + 1 && isRed(target.suit) !== isRed(card.suit);
}

export function canMoveToFoundation(card: Card, pile: readonly Card[], suit: Suit): boolean {
  if (!card.faceUp || card.suit !== suit) return false;
  const top = pile[pile.length - 1];
  return top ? card.rank === top.rank + 1 : card.rank === 1;
}

function isValidFaceUpSequence(cards: readonly Card[]): boolean {
  return (
    cards.length > 0 &&
    cards.every((card, index) => {
      if (!card.faceUp) return false;
      if (index === 0) return true;
      const previous = cards[index - 1];
      return (
        !!previous && previous.rank === card.rank + 1 && isRed(previous.suit) !== isRed(card.suit)
      );
    })
  );
}

function revealTop(tableau: Card[][], column: number): void {
  const pile = tableau[column];
  const top = pile?.[pile.length - 1];
  if (top && !top.faceUp) pile[pile.length - 1] = { ...top, faceUp: true };
}

export function drawSolitaireCard(state: SolitaireState): SolitaireState {
  if (state.stock.length === 0) {
    if (state.waste.length === 0) return state;
    return {
      ...state,
      stock: state.waste
        .slice()
        .reverse()
        .map((card) => ({ ...card, faceUp: false })),
      waste: [],
      moves: state.moves + 1,
    };
  }
  const card = state.stock[state.stock.length - 1];
  if (!card) return state;
  return {
    ...state,
    stock: state.stock.slice(0, -1),
    waste: [...state.waste, { ...card, faceUp: true }],
    moves: state.moves + 1,
  };
}

export function moveSolitaireCard(
  state: SolitaireState,
  source: SolitaireSource,
  destination: SolitaireDestination,
): SolitaireState {
  let moving: Card[] = [];
  const tableau = state.tableau.map((pile) => [...pile]);
  let waste = [...state.waste];
  const foundations: Foundation = {
    clubs: [...state.foundations.clubs],
    diamonds: [...state.foundations.diamonds],
    hearts: [...state.foundations.hearts],
    spades: [...state.foundations.spades],
  };

  if (
    source.type === "foundation" &&
    destination.type === "foundation" &&
    source.suit === destination.suit
  )
    return state;

  if (source.type === "waste") {
    const card = waste[waste.length - 1];
    if (!card) return state;
    moving = [card];
    waste = waste.slice(0, -1);
  } else if (source.type === "foundation") {
    const pile = foundations[source.suit];
    const card = pile[pile.length - 1];
    if (!card) return state;
    moving = [card];
    foundations[source.suit] = pile.slice(0, -1);
  } else {
    const pile = tableau[source.column];
    if (!pile || !Number.isInteger(source.index) || source.index < 0 || source.index >= pile.length)
      return state;
    moving = pile.slice(source.index);
    if (!isValidFaceUpSequence(moving)) return state;
    tableau[source.column] = pile.slice(0, source.index);
  }

  const card = moving[0];
  if (!card) return state;
  if (destination.type === "foundation") {
    if (
      moving.length !== 1 ||
      !canMoveToFoundation(card, foundations[destination.suit] ?? [], destination.suit)
    )
      return state;
    foundations[destination.suit] = [...(foundations[destination.suit] ?? []), card];
  } else {
    if (
      !Number.isInteger(destination.column) ||
      destination.column < 0 ||
      destination.column >= tableau.length
    )
      return state;
    if (source.type === "tableau" && source.column === destination.column) return state;
    const targetPile = tableau[destination.column] ?? [];
    const target = targetPile[targetPile.length - 1];
    if (!canMoveToTableau(card, target)) return state;
    tableau[destination.column] = [...targetPile, ...moving];
  }

  if (source.type === "tableau") revealTop(tableau, source.column);
  return {
    stock: state.stock,
    waste,
    foundations,
    tableau,
    moves: state.moves + 1,
  };
}

export function hasWonSolitaire(state: SolitaireState): boolean {
  return SUITS.every((suit) => state.foundations[suit].length === RANKS_PER_SUIT);
}
