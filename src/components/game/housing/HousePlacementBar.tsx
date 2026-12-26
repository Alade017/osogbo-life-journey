import { useState } from "react";
import { RotateCw, Move, X, Check, Package } from "lucide-react";

type Props = {
  itemName: string;
  occupied: boolean;
  disabled: boolean;
  onRotate: () => void;
  onCancel: () => void;
  onPlace: () => void;
  /** Removes the item from the room; it returns to the inventory. Omit to hide Store. */
  onStore?: () => void;
  /** The guide's suggestion for this item. */
  guideHint?: string | undefined;
  /** Notes for a placement that goes against the guide. They inform only. */
  warnings?: readonly string[];
};

/** Shown while an item is being moved: pick a grid cell, then Place, Turn, Store or Cancel. */
export function HousePlacementBar({
  itemName,
  occupied,
  disabled,
  onRotate,
  onCancel,
  onPlace,
  onStore,
  guideHint,
  warnings = [],
}: Props) {
  const [confirmStore, setConfirmStore] = useState(false);

  if (confirmStore && onStore) {
    return (
      <div className="house-placement-bar" role="alertdialog" aria-label="Store item?">
        <div className="house-placement-copy">
          <strong>Store {itemName}?</strong>
          <span>It will return to your inventory.</span>
        </div>
        <div className="house-placement-actions">
          <button type="button" onClick={() => setConfirmStore(false)} disabled={disabled}>
            Keep it
          </button>
          <button
            type="button"
            onClick={onStore}
            disabled={disabled}
            className="house-placement-place"
          >
            <Package size={16} aria-hidden="true" />
            Store
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="house-placement-bar" role="toolbar" aria-label="Placing item">
      <div className="house-placement-copy">
        <strong>{itemName}</strong>
        <span>
          {occupied ? "That spot is taken. Pick another cell." : "Drag it or use ← → ↑ ↓ · R turns"}
        </span>
        {guideHint && <span className="house-placement-hint">Suggested: {guideHint}</span>}
        {warnings.map((note) => (
          <span className="house-placement-warning" key={note}>
            {note}
          </span>
        ))}
      </div>
      <div className="house-placement-actions">
        <button type="button" onClick={onRotate} disabled={disabled} aria-label="Turn 45 degrees">
          <RotateCw size={16} aria-hidden="true" />
          Turn
        </button>
        <button type="button" disabled aria-label="Move mode is active">
          <Move size={16} aria-hidden="true" />
          Move
        </button>
        {onStore && (
          <button type="button" onClick={() => setConfirmStore(true)} disabled={disabled}>
            <Package size={16} aria-hidden="true" />
            Store
          </button>
        )}
        <button type="button" onClick={onCancel} disabled={disabled}>
          <X size={16} aria-hidden="true" />
          Cancel
        </button>
        <button
          type="button"
          onClick={onPlace}
          disabled={disabled || occupied}
          className="house-placement-place"
        >
          <Check size={16} aria-hidden="true" />
          Place
        </button>
      </div>
    </div>
  );
}
