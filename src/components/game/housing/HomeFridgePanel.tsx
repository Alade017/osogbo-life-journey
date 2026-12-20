import { useEffect, useRef, useState, type ReactNode } from "react";
import { Clock3, Snowflake, X } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchHomeFoodStorage, rpc, type FoodStorageRow } from "@/lib/game";
import { expiryLabel, isExpiringSoon } from "./fridge-sheet-data";
import "@/components/ui/bottom-sheet.css";

type Props = {
  roomLabel: string;
  disabledReason: string | null;
  hasFreezer: boolean;
  hasFridge: boolean;
  onClose: () => void;
};

/** Shared food-storage sheet for the fridge and deep freezer; storage rules stay server-authoritative. */
export function HomeFridgePanel({ roomLabel, disabledReason, hasFreezer, hasFridge, onClose }: Props) {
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
      if (previous instanceof HTMLElement && previous.isConnected && document.activeElement === document.body)
        previous.focus({ preventScroll: true });
    };
  }, []);

  const now = Date.now();
  const rows: FoodStorageRow[] = storage.data ?? [];
  const groups = [
    { location: "fridge" as const, title: "In the fridge" },
    { location: "freezer" as const, title: "In the deep freezer" },
    { location: "kitchen" as const, title: "Kitchen storage" },
  ];

  const moveOne = async (row: FoodStorageRow, targetLocation: "fridge" | "kitchen" | "freezer") => {
    if (movingId || disabledReason || !row.item ||
      (row.storage_location !== "freezer" && row.expires_at !== null && Date.parse(row.expires_at) <= Date.now())) return;
    setMovingId(row.id);
    setTransferError("");
    const key = `${row.id}:${targetLocation}`;
    const requestId = requestIds.current.get(key) ?? globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
    requestIds.current.set(key, requestId);
    try {
      await rpc.transferFoodStock({ stockId: row.id, targetLocation, quantity: 1, requestId });
      requestIds.current.delete(key);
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
    <section className="home-furniture-panel app-bottom-sheet home-fridge-panel" role="region"
      aria-label="Food storage" aria-busy={storage.isLoading || !!movingId} tabIndex={-1}>
      <header className="home-furniture-heading">
        <div className="home-furniture-title">
          <h2>Food storage</h2>
          <p>{roomLabel} · Fridge, freezer and kitchen</p>
        </div>
        <button ref={closeButton} type="button" className="home-furniture-close"
          aria-label="Close food storage" onClick={onClose}><X size={20} aria-hidden="true" /></button>
      </header>
      <div className="home-furniture-body">
        {storage.isLoading && <p className="home-task-notice" role="status">Loading your food storage…</p>}
        {storage.isError && <div className="home-task-notice" role="alert">
          <p>Your food storage could not be loaded.</p>
          <button type="button" onClick={() => void storage.refetch()}>Try again</button>
        </div>}
        {!storage.isLoading && !storage.isError && rows.length === 0 &&
          <p className="home-task-notice" role="status">Your food storage is empty. Buy ingredients or cook a meal first.</p>}
        {disabledReason && <p className="home-task-notice" role="status">{disabledReason}</p>}
        {transferError && <p className="home-task-notice" role="alert">{transferError}</p>}
        {groups.map(({ location, title }) => {
          const sectionRows = rows.filter((row) => row.storage_location === location);
          if (!sectionRows.length) return null;
          return <StorageSection key={location} title={title}>
            {sectionRows.map((row) => <StorageLine key={row.id} row={row} now={now}
              moving={movingId === row.id} busy={!!movingId} disabled={!!disabledReason}
              hasFreezer={hasFreezer} hasFridge={hasFridge}
              onMove={(target) => void moveOne(row, target)} />)}
          </StorageSection>;
        })}
      </div>
    </section>
  );
}

function StorageSection({ title, children }: { title: string; children: ReactNode }) {
  return <section className="home-fridge-section" aria-label={title}>
    <p className="home-furniture-eyebrow">{title}</p><ul className="home-fridge-list">{children}</ul>
  </section>;
}

function StorageLine({ row, now, moving, busy, disabled, hasFreezer, hasFridge, onMove }: {
  row: FoodStorageRow; now: number; moving: boolean; busy: boolean; disabled: boolean;
  hasFreezer: boolean; hasFridge: boolean; onMove: (target: "fridge" | "kitchen" | "freezer") => void;
}) {
  const frozen = row.storage_location === "freezer";
  const expired = !frozen && row.expires_at !== null && Date.parse(row.expires_at) <= now;
  const soon = !frozen && isExpiringSoon(row, now);
  const name = row.item?.name ?? "Unknown item";
  const normalTarget = frozen ? (hasFridge ? "fridge" : "kitchen") : row.storage_location === "fridge" ? "kitchen" : "fridge";
  const canFreeze = !frozen && hasFreezer;
  const canMoveNormally = frozen || row.storage_location === "fridge" || hasFridge;
  const frozenLabel = row.frozen_remaining_seconds == null
    ? "Frozen · no expiry"
    : `Frozen · ${formatRemaining(row.frozen_remaining_seconds)} left`;
  return <li className={soon ? "home-fridge-row home-food-storage-row home-fridge-soon" : "home-fridge-row home-food-storage-row"}>
    <span className="home-fridge-name">{name}<span className="home-fridge-qty"> × {row.quantity}</span></span>
    <span className="home-fridge-expiry"><Clock3 size={12} aria-hidden="true" /> {frozen ? frozenLabel : expiryLabel(row, now)}</span>
    <div className="home-food-storage-actions">
      {canMoveNormally && <button type="button" className="home-eat-button" aria-label={`${frozen ? "Thaw" : "Move"} 1 ${name} to ${normalTarget}`}
        disabled={busy || disabled || expired || !row.item || (frozen && !hasFreezer)} onClick={() => onMove(normalTarget)}>
        {moving ? "Moving…" : frozen ? `Thaw 1 to ${normalTarget}` : `Move 1 to ${normalTarget}`}
      </button>}
      {canFreeze && <button type="button" className="home-eat-button" aria-label={`Freeze 1 ${name}`}
        disabled={busy || disabled || expired || !row.item} onClick={() => onMove("freezer")}>
        <Snowflake size={13} aria-hidden="true" /> Freeze 1
      </button>}
    </div>
  </li>;
}

function formatRemaining(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.ceil(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.ceil(seconds / 3600)}h`;
  return `${Math.ceil(seconds / 86400)}d`;
}
