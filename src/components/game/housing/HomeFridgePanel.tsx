import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Clock3, X } from "lucide-react";
import { fetchHomeFoodStorage, rpc, type FoodStorageRow } from "@/lib/game";
import { expiryLabel, isExpiringSoon } from "./fridge-sheet-data";
import "@/components/ui/bottom-sheet.css";

type Props = {
  roomLabel: string;
  disabledReason: string | null;
  onClose: () => void;
};

/** Home food storage sheet: move food between the kitchen and a placed fridge. */
export function HomeFridgePanel({ roomLabel, disabledReason, onClose }: Props) {
  const storage = useQuery({ queryKey: ["food-home-storage"], queryFn: fetchHomeFoodStorage });
  const queryClient = useQueryClient();
  const closeButton = useRef<HTMLButtonElement>(null);
  const requestIds = useRef(new Map<string, string>());
  const onCloseRef = useRef(onClose);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [transferError, setTransferError] = useState("");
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
  const rows: FoodStorageRow[] = storage.data ?? [];
  const fridgeRows = rows.filter((row) => row.storage_location === "fridge");
  const kitchenRows = rows.filter((row) => row.storage_location === "kitchen");

  const moveOne = async (row: FoodStorageRow) => {
    if (
      movingId ||
      disabledReason ||
      !row.item ||
      (row.expires_at !== null && Date.parse(row.expires_at) <= Date.now())
    ) {
      return;
    }
    setMovingId(row.id);
    setTransferError("");
    const requestId =
      requestIds.current.get(row.id) ??
      globalThis.crypto?.randomUUID?.() ??
      `${Date.now()}-${Math.random()}`;
    requestIds.current.set(row.id, requestId);
    try {
      await rpc.transferFoodStock({
        stockId: row.id,
        targetLocation: row.storage_location === "fridge" ? "kitchen" : "fridge",
        quantity: 1,
        requestId,
      });
      requestIds.current.delete(row.id);
      await Promise.allSettled([
        queryClient.invalidateQueries({ queryKey: ["food-home-storage"] }),
        queryClient.invalidateQueries({ queryKey: ["food-fridge"] }),
        queryClient.invalidateQueries({ queryKey: ["food-kitchen"] }),
      ]);
    } catch (error) {
      setTransferError(error instanceof Error ? error.message : "Food could not be moved.");
    } finally {
      setMovingId(null);
    }
  };

  return (
    <section
      className="home-furniture-panel app-bottom-sheet home-fridge-panel"
      role="region"
      aria-label="Food storage"
      aria-busy={storage.isLoading || !!movingId}
      tabIndex={-1}
    >
      <header className="home-furniture-heading">
        <div className="home-furniture-title">
          <h2>Food storage</h2>
          <p>{roomLabel} · Fridge and kitchen</p>
        </div>
        <button
          ref={closeButton}
          type="button"
          className="home-furniture-close"
          aria-label="Close food storage"
          onClick={onClose}
        >
          <X size={20} aria-hidden="true" />
        </button>
      </header>

      <div className="home-furniture-body">
        {storage.isLoading && (
          <p className="home-task-notice" role="status">Loading your food storage…</p>
        )}
        {storage.isError && (
          <div className="home-task-notice" role="alert">
            <p>Your food storage could not be loaded.</p>
            <button type="button" onClick={() => void storage.refetch()}>Try again</button>
          </div>
        )}
        {!storage.isLoading && !storage.isError && rows.length === 0 && (
          <p className="home-task-notice" role="status">
            Your food storage is empty. Buy ingredients from a shop or cook a meal first.
          </p>
        )}
        {disabledReason && <p className="home-task-notice" role="status">{disabledReason}</p>}
        {transferError && <p className="home-task-notice" role="alert">{transferError}</p>}

        {fridgeRows.length > 0 && (
          <StorageSection title="In the fridge">
            {fridgeRows.map((row) => (
              <StorageLine
                key={row.id}
                row={row}
                now={now}
                moving={movingId === row.id}
                busy={!!movingId}
                onMove={() => void moveOne(row)}
              />
            ))}
          </StorageSection>
        )}

        {kitchenRows.length > 0 && (
          <StorageSection title="Kitchen storage">
            {kitchenRows.map((row) => (
              <StorageLine
                key={row.id}
                row={row}
                now={now}
                moving={movingId === row.id}
                busy={!!movingId}
                onMove={() => void moveOne(row)}
              />
            ))}
          </StorageSection>
        )}
      </div>
    </section>
  );
}

function StorageSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="home-fridge-section" aria-label={title}>
      <p className="home-furniture-eyebrow">{title}</p>
      <ul className="home-fridge-list">{children}</ul>
    </section>
  );
}

function StorageLine({
  row,
  now,
  moving,
  busy,
  onMove,
}: {
  row: FoodStorageRow;
  now: number;
  moving: boolean;
  busy: boolean;
  onMove: () => void;
}) {
  const expired = row.expires_at !== null && Date.parse(row.expires_at) <= now;
  const soon = isExpiringSoon(row, now);
  const target = row.storage_location === "fridge" ? "kitchen" : "fridge";
  const name = row.item?.name ?? "Unknown item";

  return (
    <li
      className={
        soon
          ? "home-fridge-row home-food-storage-row home-fridge-soon"
          : "home-fridge-row home-food-storage-row"
      }
    >
      <span className="home-fridge-name">
        {name}
        <span className="home-fridge-qty"> × {row.quantity}</span>
      </span>
      <span className="home-fridge-expiry">
        <Clock3 size={12} aria-hidden="true" /> {expiryLabel(row, now)}
      </span>
      <button
        type="button"
        className="home-eat-button"
        aria-label={`Move 1 ${name} to ${target}`}
        disabled={busy || !!disabledReason || expired || !row.item}
        onClick={onMove}
      >
        {moving ? "Moving…" : `Move 1 to ${target}`}
      </button>
    </li>
  );
}
