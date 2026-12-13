import { useEffect, useRef, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Clock3, X } from "lucide-react";
import { fetchFridgeMeals, type FridgeRow } from "@/lib/game";
import { expiryLabel, isExpiringSoon, splitFridgeRows } from "./fridge-sheet-data";
import "@/components/ui/bottom-sheet.css";

type Props = {
  roomLabel: string;
  onClose: () => void;
};

/** Fridge sheet: finished meals on top, fresh food stuffs below. Read-only; cooking draws on it. */
export function HomeFridgePanel({ roomLabel, onClose }: Props) {
  const fridge = useQuery({ queryKey: ["food-fridge"], queryFn: fetchFridgeMeals });
  const closeButton = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const previous = document.activeElement;
    closeButton.current?.focus({ preventScroll: true });
    const dismiss = () => onCloseRef.current();
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      dismiss();
    };
    window.addEventListener("keydown", escape);
    window.addEventListener("osogbo-hud-dismiss-panels", dismiss);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("osogbo-hud-dismiss-panels", dismiss);
      if (
        previous instanceof HTMLElement &&
        previous.isConnected &&
        document.activeElement === document.body
      )
        previous.focus({ preventScroll: true });
    };
  }, []);

  const now = Date.now();
  const rows: FridgeRow[] = fridge.data ?? [];
  const { readyFood, foodStuffs } = splitFridgeRows(rows);

  return (
    <section
      className="home-furniture-panel app-bottom-sheet home-fridge-panel"
      role="region"
      aria-label="Fridge"
      aria-busy={fridge.isLoading}
      tabIndex={-1}
    >
      <header className="home-furniture-heading">
        <div className="home-furniture-title">
          <h2>Fridge</h2>
          <p>{roomLabel}</p>
        </div>
        <button
          ref={closeButton}
          type="button"
          className="home-furniture-close"
          aria-label="Close fridge"
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="home-furniture-body">
        {fridge.isLoading && (
          <p className="home-task-notice" role="status">
            Loading your fridge…
          </p>
        )}
        {fridge.isError && (
          <div className="home-task-notice" role="alert">
            <p>Your fridge could not be loaded.</p>
            <button type="button" onClick={() => void fridge.refetch()}>
              Try again
            </button>
          </div>
        )}
        {!fridge.isLoading && !fridge.isError && rows.length === 0 && (
          <p className="home-task-notice" role="status">
            Your fridge is empty. Buy fresh food from a shop to keep it here.
          </p>
        )}

        {readyFood.length > 0 && (
          <FridgeSection title="Ready food">
            {readyFood.map((row) => (
              <FridgeLine key={row.id} row={row} now={now} />
            ))}
          </FridgeSection>
        )}

        {foodStuffs.length > 0 && (
          <FridgeSection title="Food stuffs">
            {foodStuffs.map((row) => (
              <FridgeLine key={row.id} row={row} now={now} />
            ))}
          </FridgeSection>
        )}
      </div>
    </section>
  );
}

function FridgeSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="home-fridge-section" aria-label={title}>
      <p className="home-furniture-eyebrow">{title}</p>
      <ul className="home-fridge-list">{children}</ul>
    </section>
  );
}

function FridgeLine({ row, now }: { row: FridgeRow; now: number }) {
  const soon = isExpiringSoon(row, now);
  return (
    <li className={soon ? "home-fridge-row home-fridge-soon" : "home-fridge-row"}>
      <span className="home-fridge-name">
        {row.item?.name ?? "Unknown item"}
        <span className="home-fridge-qty"> × {row.quantity}</span>
      </span>
      <span className="home-fridge-expiry">
        <Clock3 size={12} aria-hidden="true" /> {expiryLabel(row, now)}
      </span>
    </li>
  );
}
