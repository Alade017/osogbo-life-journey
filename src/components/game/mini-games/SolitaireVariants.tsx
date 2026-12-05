import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { SUITS, type Card, type Suit } from "@/lib/mini-games/solitaire";
import {
  createSpider,
  dealSpiderRow,
  SPIDER_COLUMNS,
  SPIDER_COMPLETED_RUNS,
  hasWonSpider,
  moveSpiderSequence,
  type SpiderSource,
  type SpiderState,
  createFreeCell,
  hasWonFreeCell,
  moveFreeCellCard,
  type FreeCellDestination,
  type FreeCellSource,
  type FreeCellState,
} from "@/lib/mini-games/solitaire-variants";

const SUIT_MARKS: Record<Suit, string> = {
  clubs: "♣",
  diamonds: "♦",
  hearts: "♥",
  spades: "♠",
};
const RANKS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function VariantCard({
  card,
  label,
  selected = false,
  onClick,
  compact = false,
  disabled = false,
}: {
  card: Card;
  label: string;
  selected?: boolean;
  onClick?: (() => void) | undefined;
  compact?: boolean;
  disabled?: boolean | undefined;
}) {
  if (!card.faceUp) {
    return (
      <button
        type="button"
        className={`sol-card sol-card-back ${compact ? "sol-card-compact" : ""}`}
        aria-label={label}
        disabled
      >
        <span className="sol-card-back-pattern" aria-hidden="true">
          ✦
        </span>
      </button>
    );
  }
  const red = card.suit === "hearts" || card.suit === "diamonds";
  return (
    <button
      type="button"
      className={`sol-card ${red ? "is-red" : "is-black"} ${selected ? "is-selected" : ""} ${compact ? "sol-card-compact" : ""}`}
      aria-label={label}
      aria-pressed={selected}
      onClick={onClick}
      disabled={disabled}
    >
      <span className="sol-card-corner">
        <strong>{RANKS[card.rank]}</strong>
        <span>{SUIT_MARKS[card.suit]}</span>
      </span>
      <span className="sol-card-centre" aria-hidden="true">
        {SUIT_MARKS[card.suit]}
      </span>
      <span className="sol-card-corner sol-card-corner-bottom" aria-hidden="true">
        <strong>{RANKS[card.rank]}</strong>
        <span>{SUIT_MARKS[card.suit]}</span>
      </span>
    </button>
  );
}

function VariantSlot({
  label,
  onClick,
  children,
  disabled = false,
}: {
  label: string;
  onClick?: () => void;
  children?: ReactNode;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      className="sol-slot"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
    >
      {children ?? <span aria-hidden="true">＋</span>}
    </button>
  );
}

function VariantToolbar({
  title,
  moves,
  onUndo,
  onNewGame,
  canUndo,
  status,
}: {
  title: string;
  moves: number;
  onUndo: () => void;
  onNewGame: () => void;
  canUndo: boolean;
  status?: string;
}) {
  return (
    <div className="sol-toolbar">
      <div>
        <strong>{title}</strong>
        <span>{status ?? `Moves ${moves}`}</span>
      </div>
      <div className="sol-actions">
        <Button variant="outline" size="sm" onClick={onUndo} disabled={!canUndo}>
          Undo
        </Button>
        <Button size="sm" onClick={onNewGame}>
          New game
        </Button>
      </div>
    </div>
  );
}

export function SpiderGame() {
  const [state, setState] = useState<SpiderState>(() => createSpider());
  const [history, setHistory] = useState<SpiderState[]>([]);
  const [selected, setSelected] = useState<SpiderSource | null>(null);
  const won = hasWonSpider(state);
  const canDeal =
    state.stock.length >= SPIDER_COLUMNS && state.tableau.every((pile) => pile.length > 0);

  const commit = (next: SpiderState) => {
    if (next === state) return;
    setHistory((items) => [...items.slice(-99), state]);
    setState(next);
    setSelected(null);
  };
  const newGame = () => {
    setState(createSpider());
    setHistory([]);
    setSelected(null);
  };
  const undo = () => {
    const previous = history[history.length - 1];
    if (!previous) return;
    setState(previous);
    setHistory((items) => items.slice(0, -1));
    setSelected(null);
  };
  const chooseCard = (column: number, index: number) => {
    if (!state.tableau[column]?.[index]?.faceUp) return;
    if (selected?.column === column && selected.index === index) {
      setSelected(null);
      return;
    }
    if (selected) {
      commit(moveSpiderSequence(state, selected, column));
      return;
    }
    setSelected({ column, index });
  };
  return (
    <section className="mg-game sol-game sol-variant-game" aria-label="Spider Solitaire">
      <VariantToolbar
        title="Spider Solitaire · 1 suit"
        moves={state.moves}
        status={
          won
            ? `Eight complete runs — you won! · Moves ${state.moves}`
            : `${state.completedRuns}/${SPIDER_COMPLETED_RUNS} runs · ${state.stock.length} cards to deal · Moves ${state.moves}`
        }
        onUndo={undo}
        onNewGame={newGame}
        canUndo={history.length > 0}
      />
      <div className="sol-spider-stock">
        <button
          type="button"
          className="sol-card sol-card-back sol-spider-deal"
          onClick={() => commit(dealSpiderRow(state))}
          disabled={!canDeal || won}
          aria-label={`Deal one card to each column, ${state.stock.length} cards remaining`}
        >
          <span className="sol-card-back-pattern" aria-hidden="true">
            ✦
          </span>
        </button>
        <span>
          <strong>{state.stock.length}</strong> cards · Deal one to each column
        </span>
        <span className="sol-spider-runs" aria-label={`${state.completedRuns} of 8 completed runs`}>
          ♠ {state.completedRuns}/8
        </span>
      </div>
      <div className="sol-spider-tableau" role="group" aria-label="Spider ten-column tableau">
        {state.tableau.map((pile, column) => (
          <div
            className="sol-spider-column"
            key={column}
            role="group"
            aria-label={`Spider column ${column + 1}`}
          >
            {pile.length === 0 ? (
              <VariantSlot
                label={`Empty Spider column ${column + 1}`}
                onClick={() => selected && commit(moveSpiderSequence(state, selected, column))}
                disabled={!selected}
              />
            ) : (
              pile.map((card, index) => (
                <div
                  className={`sol-spider-stacked ${card.faceUp ? "is-face-up" : "is-face-down"}`}
                  key={card.id}
                >
                  <VariantCard
                    card={card}
                    compact
                    selected={selected?.column === column && selected.index === index}
                    label={
                      card.faceUp
                        ? `${RANKS[card.rank]} of spades, column ${column + 1}`
                        : `Face-down card, column ${column + 1}`
                    }
                    onClick={() => chooseCard(column, index)}
                  />
                </div>
              ))
            )}
          </div>
        ))}
      </div>
      {selected && (
        <p className="sol-selection" role="status">
          Sequence selected. Choose a column with a card one rank higher, or an empty column.
        </p>
      )}
      {!canDeal && state.stock.length > 0 && (
        <p className="sol-variant-hint">Fill every empty column before dealing another row.</p>
      )}
      {won && (
        <div className="sol-win" role="status">
          <strong>Spider complete!</strong>
          <span>All eight runs have been cleared.</span>
          <Button onClick={newGame}>Play again</Button>
        </div>
      )}
    </section>
  );
}

export function FreeCellGame() {
  const [state, setState] = useState<FreeCellState>(() => createFreeCell());
  const [history, setHistory] = useState<FreeCellState[]>([]);
  const [selected, setSelected] = useState<FreeCellSource | null>(null);
  const won = hasWonFreeCell(state);

  const commit = (next: FreeCellState) => {
    if (next === state) return;
    setHistory((items) => [...items.slice(-99), state]);
    setState(next);
    setSelected(null);
  };
  const newGame = () => {
    setState(createFreeCell());
    setHistory([]);
    setSelected(null);
  };
  const undo = () => {
    const previous = history[history.length - 1];
    if (!previous) return;
    setState(previous);
    setHistory((items) => items.slice(0, -1));
    setSelected(null);
  };
  const chooseSource = (source: FreeCellSource) => {
    if (
      selected &&
      selected.type === source.type &&
      ((source.type === "tableau" &&
        selected.type === "tableau" &&
        source.column === selected.column) ||
        (source.type === "freecell" &&
          selected.type === "freecell" &&
          source.cell === selected.cell) ||
        (source.type === "foundation" &&
          selected.type === "foundation" &&
          source.suit === selected.suit))
    ) {
      setSelected(null);
      return;
    }
    if (selected) {
      const destination: FreeCellDestination =
        source.type === "tableau"
          ? { type: "tableau", column: source.column }
          : source.type === "freecell"
            ? { type: "freecell", cell: source.cell }
            : { type: "foundation", suit: source.suit };
      commit(moveFreeCellCard(state, selected, destination));
      return;
    }
    setSelected(source);
  };
  const moveTo = (destination: FreeCellDestination) => {
    if (selected) commit(moveFreeCellCard(state, selected, destination));
  };
  return (
    <section className="mg-game sol-game sol-variant-game" aria-label="FreeCell Solitaire">
      <VariantToolbar
        title="FreeCell Solitaire"
        moves={state.moves}
        status={
          won
            ? `All four foundations complete — you won! · Moves ${state.moves}`
            : `Use the four free cells to organise your moves. · Moves ${state.moves}`
        }
        onUndo={undo}
        onNewGame={newGame}
        canUndo={history.length > 0}
      />
      <div className="sol-freecell-top">
        <div className="sol-freecell-group" role="group" aria-label="Free cells">
          {state.freeCells.map((card, cell) => (
            <div className="sol-pile" key={cell}>
              {card ? (
                <VariantCard
                  card={card}
                  label={`Free cell ${cell + 1}, ${RANKS[card.rank]} of ${card.suit}`}
                  selected={selected?.type === "freecell" && selected.cell === cell}
                  onClick={() => chooseSource({ type: "freecell", cell })}
                />
              ) : (
                <VariantSlot
                  label={`Empty free cell ${cell + 1}`}
                  onClick={() => moveTo({ type: "freecell", cell })}
                  disabled={!selected}
                />
              )}
              <small>Free {cell + 1}</small>
            </div>
          ))}
        </div>
        <div className="sol-freecell-group" role="group" aria-label="Foundations">
          {SUITS.map((suit) => {
            const pile = state.foundations[suit];
            const top = pile[pile.length - 1];
            return (
              <div className="sol-pile" key={suit}>
                {top ? (
                  <VariantCard
                    card={top}
                    label={`${suit} foundation, ${RANKS[top.rank]}`}
                    selected={selected?.type === "foundation" && selected.suit === suit}
                    onClick={() => chooseSource({ type: "foundation", suit })}
                  />
                ) : (
                  <VariantSlot
                    label={`Empty ${suit} foundation`}
                    onClick={() => moveTo({ type: "foundation", suit })}
                    disabled={!selected}
                  >
                    <span className={suit === "hearts" || suit === "diamonds" ? "is-red" : ""}>
                      {SUIT_MARKS[suit]}
                    </span>
                  </VariantSlot>
                )}
                <small>{SUIT_MARKS[suit]}</small>
              </div>
            );
          })}
        </div>
      </div>
      <div className="sol-freecell-tableau" role="group" aria-label="FreeCell eight-column tableau">
        {state.tableau.map((pile, column) => {
          return (
            <div
              className="sol-freecell-column"
              key={column}
              role="group"
              aria-label={`FreeCell column ${column + 1}`}
            >
              {pile.length === 0 ? (
                <VariantSlot
                  label={`Empty tableau column ${column + 1}`}
                  onClick={() => moveTo({ type: "tableau", column })}
                  disabled={!selected}
                />
              ) : (
                <div className="sol-freecell-stack">
                  {pile.map((card, index) => {
                    const isTop = index === pile.length - 1;
                    return (
                      <VariantCard
                        key={card.id}
                        card={card}
                        label={`${RANKS[card.rank]} of ${card.suit}, column ${column + 1}${isTop ? "" : ", not movable until exposed"}`}
                        selected={
                          isTop && selected?.type === "tableau" && selected.column === column
                        }
                        onClick={
                          isTop ? () => chooseSource({ type: "tableau", column }) : undefined
                        }
                        disabled={!isTop}
                      />
                    );
                  })}
                </div>
              )}
              <small>{pile.length} cards</small>
            </div>
          );
        })}
      </div>
      {selected && (
        <p className="sol-selection" role="status">
          Card selected. Move it to an empty free cell, a valid tableau column or its next
          foundation spot.
        </p>
      )}
      {won && (
        <div className="sol-win" role="status">
          <strong>FreeCell complete!</strong>
          <span>All 52 cards are home.</span>
          <Button onClick={newGame}>Play again</Button>
        </div>
      )}
    </section>
  );
}
