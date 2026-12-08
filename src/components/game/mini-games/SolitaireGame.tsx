import { useState, type CSSProperties, type ReactNode } from "react";
import { SpiderGame, FreeCellGame } from "@/components/game/mini-games/SolitaireVariants";
import { Button } from "@/components/ui/button";
import {
  SUITS,
  createSolitaire,
  drawSolitaireCard,
  hasWonSolitaire,
  moveSolitaireCard,
  type Card,
  type SolitaireSource,
  type Suit,
} from "@/lib/mini-games/solitaire";

const SUIT_MARKS: Record<Suit, string> = {
  clubs: "♣",
  diamonds: "♦",
  hearts: "♥",
  spades: "♠",
};
const RANK_LABELS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function PlayingCard({
  card,
  selected = false,
  onClick,
  label,
  disabled = false,
}: {
  card: Card;
  selected?: boolean;
  onClick?: () => void;
  label: string;
  disabled?: boolean;
}) {
  if (!card.faceUp) {
    return (
      <button
        type="button"
        className="sol-card sol-card-back"
        onClick={onClick}
        aria-label={label}
        disabled={disabled}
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
      className={`sol-card ${red ? "is-red" : "is-black"} ${selected ? "is-selected" : ""}`}
      onClick={onClick}
      aria-label={label}
      aria-pressed={selected}
      disabled={disabled}
    >
      <span className="sol-card-corner">
        <strong>{RANK_LABELS[card.rank]}</strong>
        <span>{SUIT_MARKS[card.suit]}</span>
      </span>
      <span className="sol-card-centre" aria-hidden="true">
        {SUIT_MARKS[card.suit]}
      </span>
      <span className="sol-card-corner sol-card-corner-bottom" aria-hidden="true">
        <strong>{RANK_LABELS[card.rank]}</strong>
        <span>{SUIT_MARKS[card.suit]}</span>
      </span>
    </button>
  );
}

function EmptySlot({
  label,
  onClick,
  children,
  disabled = !onClick,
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
      onClick={onClick}
      aria-label={label}
      disabled={disabled}
    >
      {children ?? <span aria-hidden="true">＋</span>}
    </button>
  );
}

function KlondikeGame() {
  const [state, setState] = useState(() => createSolitaire());
  const [history, setHistory] = useState<(typeof state)[]>([]);
  const [selected, setSelected] = useState<SolitaireSource | null>(null);
  const won = hasWonSolitaire(state);

  const commit = (next: typeof state) => {
    if (next === state) return false;
    setHistory((items) => [...items.slice(-99), state]);
    setState(next);
    setSelected(null);
    return true;
  };
  const draw = () => {
    if (!won) commit(drawSolitaireCard(state));
  };
  const selectSource = (source: SolitaireSource) => {
    if (!selected) {
      setSelected(source);
      return;
    }
    const sameSource =
      selected.type === source.type &&
      (selected.type !== "tableau" ||
        (source.type === "tableau" &&
          selected.column === source.column &&
          selected.index === source.index)) &&
      (selected.type !== "foundation" ||
        (source.type === "foundation" && selected.suit === source.suit));
    setSelected(sameSource ? null : source);
  };
  const moveToTableau = (column: number) => {
    if (!selected) return;
    commit(moveSolitaireCard(state, selected, { type: "tableau", column }));
  };
  const moveToFoundation = (suit: Suit) => {
    if (!selected) return;
    commit(moveSolitaireCard(state, selected, { type: "foundation", suit }));
  };
  const newGame = () => {
    setState(createSolitaire());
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
  const wasteTop = state.waste[state.waste.length - 1];

  return (
    <section className="mg-game sol-game" aria-label="Klondike Solitaire">
      <div className="sol-toolbar">
        <div>
          <strong>Klondike Solitaire</strong>
          <span>{won ? "You cleared all four foundations!" : `Moves ${state.moves}`}</span>
        </div>
        <div className="sol-actions">
          <Button variant="outline" size="sm" onClick={undo} disabled={history.length === 0}>
            Undo
          </Button>
          <Button size="sm" onClick={newGame}>
            New game
          </Button>
        </div>
      </div>
      <div className="sol-piles" role="group" aria-label="Stock, waste and foundations">
        <div className="sol-pile">
          {state.stock.length > 0 ? (
            <button
              type="button"
              className="sol-card sol-card-back"
              onClick={draw}
              aria-label={`Draw from stock, ${state.stock.length} cards remaining`}
            >
              <span className="sol-card-back-pattern" aria-hidden="true">
                ✦
              </span>
            </button>
          ) : (
            <EmptySlot
              label={state.waste.length ? "Recycle waste into stock" : "Stock empty"}
              onClick={draw}
              disabled={state.waste.length === 0}
            />
          )}
          <small>Stock · {state.stock.length}</small>
        </div>
        <div className="sol-pile">
          {wasteTop ? (
            <PlayingCard
              card={wasteTop}
              label={`Waste ${RANK_LABELS[wasteTop.rank]} of ${wasteTop.suit}`}
              onClick={() => selectSource({ type: "waste" })}
              selected={selected?.type === "waste"}
            />
          ) : (
            <EmptySlot label="Waste pile empty" />
          )}
          <small>Waste</small>
        </div>
        <div className="sol-foundations">
          {SUITS.map((suit) => {
            const top = state.foundations[suit][state.foundations[suit].length - 1];
            return (
              <div className="sol-pile" key={suit}>
                {top ? (
                  <PlayingCard
                    card={top}
                    label={`${suit} foundation, ${RANK_LABELS[top.rank]}`}
                    onClick={() => {
                      if (selected?.type === "foundation" && selected.suit === suit)
                        setSelected(null);
                      else if (selected) moveToFoundation(suit);
                      else selectSource({ type: "foundation", suit });
                    }}
                    selected={selected?.type === "foundation" && selected.suit === suit}
                  />
                ) : (
                  <EmptySlot
                    label={`Place ${suit} ace here`}
                    onClick={() => moveToFoundation(suit)}
                    disabled={!selected}
                  >
                    <span className={suit === "hearts" || suit === "diamonds" ? "is-red" : ""}>
                      {SUIT_MARKS[suit]}
                    </span>
                  </EmptySlot>
                )}
                <small>{SUIT_MARKS[suit]}</small>
              </div>
            );
          })}
        </div>
      </div>
      <div className="sol-tableau" role="group" aria-label="Seven tableau columns">
        {state.tableau.map((pile, column) => (
          <div
            className="sol-column"
            key={column}
            role="group"
            aria-label={`Tableau column ${column + 1}`}
          >
            {pile.length === 0 ? (
              <EmptySlot
                label={`Empty tableau column ${column + 1}; place a king here`}
                onClick={() => moveToTableau(column)}
                disabled={!selected}
              />
            ) : (
              pile.map((card, index) => {
                const source: SolitaireSource = { type: "tableau", column, index };
                const isSelected =
                  selected?.type === "tableau" &&
                  selected.column === column &&
                  selected.index === index;
                const isTop = index === pile.length - 1;
                return (
                  <div
                    className={`sol-stacked-card ${card.faceUp ? "is-face-up" : "is-face-down"}`}
                    key={card.id}
                    style={{ "--stack-index": index } as CSSProperties}
                  >
                    <PlayingCard
                      card={card}
                      label={
                        card.faceUp
                          ? `${RANK_LABELS[card.rank]} of ${card.suit}, column ${column + 1}`
                          : `Face-down card, column ${column + 1}`
                      }
                      selected={isSelected}
                      disabled={!card.faceUp}
                      onClick={() => {
                        if (selected) {
                          if (
                            selected.type === "tableau" &&
                            selected.column === column &&
                            selected.index === index
                          ) {
                            setSelected(null);
                          } else {
                            moveToTableau(column);
                          }
                        } else if (card.faceUp) {
                          selectSource(source);
                        }
                      }}
                    />
                    {isTop && !card.faceUp && <span className="sol-card-hidden-label">Hidden</span>}
                  </div>
                );
              })
            )}
          </div>
        ))}
      </div>
      {selected && (
        <p className="sol-selection" role="status">
          Card selected. Choose a valid tableau column or matching foundation.
        </p>
      )}
      {won && (
        <div className="sol-win" role="status">
          <strong>Solitaire complete!</strong>
          <span>All 52 cards are home.</span>
          <Button onClick={newGame}>Play again</Button>
        </div>
      )}
    </section>
  );
}

type SolitaireMode = "klondike" | "spider" | "freecell";

const MODE_RULES: Record<SolitaireMode, string[]> = {
  klondike: [
    "Build four foundations from Ace to King, keeping each foundation in one suit.",
    "Build tableau columns downward in alternating colours. Only a King can start an empty column.",
    "Move a face-up card or a valid face-up sequence. Turning over a hidden card after moving the column top can open new moves.",
    "Draw one card at a time from the stock. When the stock is empty, recycle the waste pile to continue.",
    "You win when all 52 cards are in the four foundations.",
  ],
  spider: [
    "Spider uses two decks (104 cards) and ten tableau columns. This version uses one suit to keep the game approachable.",
    "Build descending sequences from King to Ace. Only face-up descending sequences can be moved together.",
    "A completed King-to-Ace run is removed automatically. Clear all eight runs to win.",
    "Deal one card to every column from the stock. You must fill every empty column before dealing another row.",
  ],
  freecell: [
    "All 52 cards are dealt face up across eight tableau columns.",
    "Build tableau columns downward in alternating colours. Any card can start an empty column.",
    "Use the four free cells to hold one card each while reorganising the tableau.",
    "Build each suit foundation upward from Ace to King. You win when all four foundations contain thirteen cards.",
    "This version moves one card per action; use Undo to reverse the previous move.",
  ],
};

function SolitaireModeRules({ mode }: { mode: SolitaireMode }) {
  return (
    <details className="mg-rules sol-inline-rules">
      <summary>
        <span>How to play</span>
        <span className="mg-rules-hint">
          {mode === "freecell"
            ? "FreeCell rules"
            : mode === "spider"
              ? "Spider rules"
              : "Klondike rules"}
        </span>
      </summary>
      <ul>
        {MODE_RULES[mode].map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
    </details>
  );
}

export function SolitaireGame() {
  const [mode, setMode] = useState<SolitaireMode | null>(null);

  if (mode === "klondike") {
    return (
      <div className="sol-mode-shell">
        <Button variant="outline" size="sm" onClick={() => setMode(null)}>
          ← Solitaire games
        </Button>
        <SolitaireModeRules mode="klondike" />
        <KlondikeGame />
      </div>
    );
  }
  if (mode === "spider") {
    return (
      <div className="sol-mode-shell">
        <Button variant="outline" size="sm" onClick={() => setMode(null)}>
          ← Solitaire games
        </Button>
        <SolitaireModeRules mode="spider" />
        <SpiderGame />
      </div>
    );
  }
  if (mode === "freecell") {
    return (
      <div className="sol-mode-shell">
        <Button variant="outline" size="sm" onClick={() => setMode(null)}>
          ← Solitaire games
        </Button>
        <SolitaireModeRules mode="freecell" />
        <FreeCellGame />
      </div>
    );
  }

  return (
    <section className="mg-game sol-mode-picker" aria-label="Solitaire variants">
      <header>
        <span className="mg-hub-eyebrow">CARD GAME COLLECTION</span>
        <h3>Choose your Solitaire</h3>
        <p>Three classic ways to play. Each has its own rules and a fresh shuffled deal.</p>
      </header>
      <details className="mg-rules sol-mode-rules">
        <summary>
          <span>How to play</span>
          <span className="mg-rules-hint">Rules for all 3 games</span>
        </summary>
        <ul>
          {MODE_RULES.klondike.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
          {MODE_RULES.spider.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
          {MODE_RULES.freecell.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </details>
      <div className="sol-mode-grid">
        <button
          type="button"
          className="sol-mode-card sol-mode-klondike"
          onClick={() => setMode("klondike")}
        >
          <span className="sol-mode-art" aria-hidden="true">
            <i>A♠</i>
            <i>Q♥</i>
            <i>K♣</i>
          </span>
          <strong>Klondike</strong>
          <small>
            Build four suit foundations from Ace to King. Draw from the stock when you need another
            card.
          </small>
          <span className="sol-mode-meta">Classic · Draw 1</span>
          <span className="sol-mode-play">Play Klondike →</span>
        </button>
        <button
          type="button"
          className="sol-mode-card sol-mode-spider"
          onClick={() => setMode("spider")}
        >
          <span className="sol-mode-art" aria-hidden="true">
            <i>K♠</i>
            <i>Q♠</i>
            <i>J♠</i>
          </span>
          <strong>Spider</strong>
          <small>Arrange descending runs from King to Ace. Clear all eight sequences to win.</small>
          <span className="sol-mode-meta">1 suit · 104 cards</span>
          <span className="sol-mode-play">Play Spider →</span>
        </button>
        <button
          type="button"
          className="sol-mode-card sol-mode-freecell"
          onClick={() => setMode("freecell")}
        >
          <span className="sol-mode-art" aria-hidden="true">
            <i>4♦</i>
            <i>5♣</i>
            <i>6♥</i>
          </span>
          <strong>FreeCell</strong>
          <small>
            Every card starts face up. Use four free cells to plan and organise your moves.
          </small>
          <span className="sol-mode-meta">1 deck · 4 free cells</span>
          <span className="sol-mode-play">Play FreeCell →</span>
        </button>
      </div>
    </section>
  );
}
