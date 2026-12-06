import type { CSSProperties } from "react";
import { CardBack } from "@/components/game/mini-games/game-art";

export function WhotShuffle({ message = "Shuffling and dealing cards…" }: { message?: string }) {
  return (
    <div className="whot-shuffle" role="status" aria-live="polite" aria-label={message}>
      <div className="whot-shuffle-deck" aria-hidden="true">
        {Array.from({ length: 5 }, (_, index) => (
          <span
            className="whot-shuffle-card"
            style={{ "--card-index": index } as CSSProperties}
            key={index}
          >
            <CardBack size="sm" />
          </span>
        ))}
      </div>
      <strong>{message}</strong>
      <span className="whot-shuffle-caption">Preparing your table</span>
    </div>
  );
}
