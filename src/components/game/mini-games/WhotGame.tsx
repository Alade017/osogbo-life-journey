import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/button";
import { useComputerTurn } from "@/components/game/mini-games/computer-turn";
import { CardBack, CardFace, ShapeGlyph } from "@/components/game/mini-games/game-art";
import { SHAPE_LABELS } from "@/components/game/mini-games/game-art-data";
import { WhotShuffle } from "@/components/game/mini-games/WhotShuffle";
import {
  SHAPES,
  bestWhotCard,
  drawWhot,
  newWhot,
  playWhot,
  playableCards,
  type Shape,
  type WhotState,
} from "@/lib/mini-games/whot";

export function WhotGame() {
  return <WhotTable />;
}

function WhotTable() {
  const [state, setState] = useState<WhotState>(() => newWhot(2));
  const [shuffling, setShuffling] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setShuffling(false), 1400);
    return () => window.clearTimeout(timer);
  }, []);
  const [overlayRoot, setOverlayRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setOverlayRoot(document.querySelector<HTMLElement>(".phone-screen") ?? document.body);
  }, []);
  const [pendingWhot, setPendingWhot] = useState<string | null>(null);
  useEffect(() => {
    if (!pendingWhot) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPendingWhot(null);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [pendingWhot]);

  const humanTurn = state.turn === 0 && state.winner === null;
  useComputerTurn(!humanTurn && state.winner === null, [state], () => {
    setState((current) => {
      const choice = bestWhotCard(current);
      if (!choice) return drawWhot(current);
      return playWhot(current, choice.cardId, choice.shape ?? undefined);
    });
  });

  const hand = state.hands[0] ?? [];
  const rival = state.hands[1] ?? [];
  const playable = humanTurn
    ? new Set(playableCards(state).map((card) => card.id))
    : new Set<string>();
  const mustDraw = humanTurn && playable.size === 0;
  const top = state.discard[state.discard.length - 1];
  const drawCount = state.pendingDraw > 0 ? state.pendingDraw : 1;
  const status =
    state.winner === 0
      ? "You won!"
      : state.winner !== null
        ? "The computer won."
        : humanTurn
          ? state.pendingDraw > 0
            ? `Penalty: defend with a ${state.pendingRank} or pick ${state.pendingDraw}.`
            : mustDraw
              ? "No matching card. Draw one from the deck."
              : `Your turn. Play shape ${SHAPE_LABELS[state.shape].toLowerCase()} or a matching number.`
          : "The computer is playing…";

  const drawFromDeck = () => setState((current) => drawWhot(current));

  return (
    <section className="mg-game mg-whot" aria-label="Whot">
      {shuffling ? (
        <WhotShuffle />
      ) : (
        <>
          <p className={`mg-status ${state.winner === 0 ? "is-win" : ""}`} role="status">
            {status}
          </p>
          <div className="mg-whot-table">
            <div className="mg-pile">
              <button
                type="button"
                className={"mg-draw-deck-button " + (mustDraw ? "is-needed" : "")}
                onClick={drawFromDeck}
                disabled={!mustDraw || state.winner !== null}
                aria-label={
                  mustDraw
                    ? `Pick ${drawCount} card${drawCount > 1 ? "s" : ""} from the deck`
                    : `Draw pile, ${state.stock.length} cards remaining`
                }
              >
                <CardBack />
                {mustDraw && <span className="mg-draw-hint">Tap to draw</span>}
              </button>
              <small>{state.stock.length} left</small>
            </div>
            <div className="mg-discard">
              {top && (
                <span key={top.id} className="mg-deal">
                  <CardFace rank={top.rank} shape={top.shape} size="lg" />
                </span>
              )}
              <small className="mg-shape-now">
                <ShapeGlyph shape={state.shape} size={14} /> {SHAPE_LABELS[state.shape]}
              </small>
            </div>
          </div>
          <div className="mg-opponent" aria-label={`Computer holds ${rival.length} cards`}>
            {rival.slice(0, 8).map((card, index) => (
              <span key={card.id} className="mg-opp-card" style={{ "--i": index } as CSSProperties}>
                <CardBack size="sm" />
              </span>
            ))}
            <small>Computer · {rival.length} cards</small>
          </div>
          {state.pendingDraw > 0 && (
            <p className="mg-penalty">Penalty running: {state.pendingDraw}</p>
          )}
          <div className="mg-hand" role="group" aria-label="Your hand">
            {hand.map((card, index) => {
              const canPlay = playable.has(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  className={`mg-hand-card ${canPlay ? "is-playable" : ""}`}
                  style={{ "--i": index } as CSSProperties}
                  disabled={!canPlay}
                  aria-label={
                    card.rank === 20
                      ? "Whot card" + (canPlay ? "" : ", not playable")
                      : `${card.rank} ${card.shape}${canPlay ? "" : ", not playable"}`
                  }
                  onClick={() => {
                    if (card.rank === 20) setPendingWhot(card.id);
                    else setState((current) => playWhot(current, card.id));
                  }}
                >
                  <CardFace rank={card.rank} shape={card.shape} size="md" />
                </button>
              );
            })}
          </div>
          {pendingWhot &&
            createPortal(
              <div className="mg-shape-overlay" onClick={() => setPendingWhot(null)}>
                <div
                  className="mg-shape-pick"
                  role="dialog"
                  aria-modal="true"
                  aria-label="Choose a shape"
                  onClick={(event) => event.stopPropagation()}
                >
                  <p>Choose the shape to call:</p>
                  <div className="mg-shape-options">
                    {SHAPES.map((shape: Shape) => (
                      <button
                        key={shape}
                        type="button"
                        onClick={() => {
                          setState((current) => playWhot(current, pendingWhot, shape));
                          setPendingWhot(null);
                        }}
                      >
                        <ShapeGlyph shape={shape} size={26} />
                        <span>{SHAPE_LABELS[shape]}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="mg-shape-cancel"
                    onClick={() => setPendingWhot(null)}
                  >
                    Cancel
                  </button>
                </div>
              </div>,
              overlayRoot ?? document.body,
            )}
          {state.winner !== null && (
            <Button
              onClick={() => {
                setState(newWhot(2));
                setShuffling(true);
                window.setTimeout(() => setShuffling(false), 1400);
              }}
            >
              Play again
            </Button>
          )}
        </>
      )}
    </section>
  );
}
