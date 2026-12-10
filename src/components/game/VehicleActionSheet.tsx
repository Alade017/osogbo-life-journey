import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { formatNaira } from "@/lib/game";
import { usePrimeRideSales } from "@/components/game/use-prime-ride-sales";

const TEST_DRIVE_SECONDS = 20;

export type VehicleModel = { id: string; label: string };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  model: VehicleModel;
  modelStatus: "loading" | "ready" | "failed";
  inspecting: boolean;
  onToggleInspect: () => void;
  onRetryModel: () => void;
};

/** Bottom sheet opened by tapping a car in PrimeRide: details, buy, inspect and a test drive. */
export function VehicleActionSheet({
  open,
  onOpenChange,
  model,
  modelStatus,
  inspecting,
  onToggleInspect,
  onRetryModel,
}: Props) {
  const { cars, catalogueError, ownedCount, balance, characterId, buy } = usePrimeRideSales();
  const car = cars.find((item) => item.model_id === model.id);
  const owned = ownedCount.get(model.id) ?? 0;
  const name = car?.name ?? model.label;
  const canAfford = !!car && balance >= car.price;

  const [confirming, setConfirming] = useState(false);
  const [driveEndsAt, setDriveEndsAt] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(TEST_DRIVE_SECONDS);
  const [driveNote, setDriveNote] = useState("");

  // Start each car with a clean sheet, and cancel a test drive when the sheet closes.
  useEffect(() => {
    setConfirming(false);
    setDriveEndsAt(null);
    setDriveNote("");
  }, [model.id, open]);

  useEffect(() => {
    if (driveEndsAt === null) return;
    const tick = () => {
      const remaining = Math.max(0, Math.ceil((driveEndsAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining === 0) {
        setDriveEndsAt(null);
        setDriveNote(`You took the ${name} for a test drive.`);
      }
    };
    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [driveEndsAt, name]);

  const buyLabel = !car
    ? "Not for sale here"
    : !characterId
      ? "Loading your account…"
      : !canAfford
        ? "Not enough funds"
        : "Buy";

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="destination-sheet-overlay" />
        <Dialog.Content
          className="destination-sheet venue-activities-sheet"
          data-venue="car-dealership"
          aria-describedby={undefined}
        >
          <Dialog.Title className="sr-only">{name}</Dialog.Title>
          <Dialog.Close className="destination-sheet-close" aria-label="Close">
            ×
          </Dialog.Close>
          <div className="destination-body">
            <header className="vehicle-details">
              <h3>{name}</h3>
              <p>
                {car ? (car.category === "exotic" ? "Exotic" : "Standard") : "Showroom vehicle"}
                {car ? ` · ${formatNaira(car.price)}` : ""}
                {owned > 0 ? ` · You own ${owned}` : ""}
              </p>
            </header>
            {catalogueError && <p role="alert">The showroom price list could not load.</p>}

            <div className="place-action-menu">
              <ul className="map-sheet-list">
                {confirming && car && canAfford ? (
                  <>
                    <li>
                      <button
                        type="button"
                        className="place-action-option"
                        disabled={buy.isPending}
                        onClick={() => {
                          buy.mutate(car.model_id);
                          setConfirming(false);
                        }}
                      >
                        <span>Confirm purchase</span>
                        <small>{formatNaira(car.price)}</small>
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        className="place-action-option"
                        onClick={() => setConfirming(false)}
                      >
                        <span>Cancel</span>
                      </button>
                    </li>
                  </>
                ) : (
                  <li>
                    <button
                      type="button"
                      className="place-action-option"
                      disabled={!car || !canAfford || !characterId || buy.isPending}
                      onClick={() => setConfirming(true)}
                    >
                      <span>{buyLabel}</span>
                      <small>
                        {car ? formatNaira(car.price) : "—"}
                        {owned > 0 ? ` · Owned: ${owned}` : ""}
                      </small>
                    </button>
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    className="place-action-option"
                    aria-pressed={inspecting}
                    disabled={modelStatus !== "ready" && !inspecting}
                    onClick={onToggleInspect}
                  >
                    <span>{inspecting ? "Return to character" : "Inspect"}</span>
                    <small>
                      {modelStatus === "ready"
                        ? "Free · 3D view"
                        : modelStatus === "failed"
                          ? "Model unavailable"
                          : "Loading model…"}
                    </small>
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    className="place-action-option"
                    disabled={driveEndsAt !== null}
                    onClick={() => {
                      setDriveNote("");
                      setSecondsLeft(TEST_DRIVE_SECONDS);
                      setDriveEndsAt(Date.now() + TEST_DRIVE_SECONDS * 1000);
                    }}
                  >
                    <span>{driveEndsAt !== null ? `Driving… ${secondsLeft}s` : "Test drive"}</span>
                    <small>Free · {TEST_DRIVE_SECONDS}s</small>
                  </button>
                </li>
              </ul>
            </div>

            {driveNote && <p role="status">{driveNote}</p>}
            {modelStatus === "failed" && (
              <button type="button" onClick={onRetryModel}>
                Retry model
              </button>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
