import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useState } from "react";
import { Clock3 } from "lucide-react";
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
  onStartInspect: () => void;
  /** Closes the sheet after an action without ending the inspection. */
  onActionClose: () => void;
  /** Shows test drive progress in the scene while the sheet is closed. */
  onDriveStatus?: (text: string) => void;
  onRetryModel: () => void;
};

/** Effects every showroom action currently has on the player; the car itself has none in the data yet. */
const NO_EFFECTS = ["Mood +0", "Health +0"];

/** One action card, laid out like the venue activity cards: icon, time, price, title and effect chips. */
function VehicleCard({
  icon,
  time,
  price,
  title,
  effects = NO_EFFECTS,
  disabled = false,
  pressed,
  onClick,
}: {
  icon: string;
  time: string;
  price: string;
  title: string;
  effects?: string[];
  disabled?: boolean;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <li>
      <button
        type="button"
        className="vehicle-card"
        disabled={disabled}
        aria-pressed={pressed}
        onClick={onClick}
      >
        <span className="vehicle-card-top">
          <span className="vehicle-card-icon" aria-hidden="true">
            {icon}
          </span>
          <span className="vehicle-card-time">
            <Clock3 size={12} aria-hidden="true" />
            {time}
          </span>
        </span>
        <span className="vehicle-card-price">{price}</span>
        <span className="vehicle-card-title">{title}</span>
        <span className="vehicle-card-effects">
          {effects.map((effect) => (
            <em key={effect}>{effect}</em>
          ))}
        </span>
      </button>
    </li>
  );
}

/** Bottom sheet opened by tapping a car in PrimeRide: details, buy, inspect and a test drive. */
export function VehicleActionSheet({
  open,
  onOpenChange,
  model,
  modelStatus,
  inspecting,
  onStartInspect,
  onActionClose,
  onDriveStatus,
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

  // Each time the sheet opens, start from the purchase step. A test drive keeps running
  // after the sheet closes, and it is only reset when a different car is shown.
  useEffect(() => {
    setConfirming(false);
  }, [open]);
  useEffect(() => {
    setDriveEndsAt(null);
    setDriveNote("");
  }, [model.id]);

  // The scene's status line follows the test drive, so it can be seen with the sheet closed.
  useEffect(() => {
    if (driveEndsAt !== null) onDriveStatus?.(`Test drive: ${secondsLeft}s left`);
  }, [driveEndsAt, secondsLeft, onDriveStatus]);
  useEffect(() => {
    if (driveNote) onDriveStatus?.(driveNote);
  }, [driveNote, onDriveStatus]);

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

            <ul className="vehicle-card-grid">
              {confirming && car && canAfford ? (
                <>
                  <VehicleCard
                    icon="✅"
                    time="Instant"
                    price={formatNaira(car.price)}
                    title={buy.isPending ? "Buying…" : "Confirm purchase"}
                    disabled={buy.isPending}
                    onClick={() => {
                      buy.mutate(car.model_id);
                      setConfirming(false);
                      onActionClose();
                    }}
                  />
                  <VehicleCard
                    icon="↩︎"
                    time="Now"
                    price="No charge"
                    title="Cancel"
                    onClick={() => setConfirming(false)}
                  />
                </>
              ) : (
                <VehicleCard
                  icon="🔑"
                  time="Instant"
                  price={car ? formatNaira(car.price) : "—"}
                  title={buyLabel}
                  disabled={!car || !canAfford || !characterId || buy.isPending}
                  onClick={() => setConfirming(true)}
                />
              )}
              <VehicleCard
                icon="🔍"
                time="Instant"
                price="Free"
                title={
                  inspecting
                    ? "Inspecting"
                    : modelStatus === "ready"
                      ? "Inspect 3D"
                      : modelStatus === "failed"
                        ? "Model unavailable"
                        : "Loading model…"
                }
                pressed={inspecting}
                disabled={inspecting || (modelStatus !== "ready" && !inspecting)}
                onClick={() => {
                  onStartInspect();
                  onActionClose();
                }}
              />
              <VehicleCard
                icon="🏁"
                time={driveEndsAt !== null ? `${secondsLeft}s` : `${TEST_DRIVE_SECONDS}s`}
                price="Free"
                title={driveEndsAt !== null ? "Driving…" : "Test drive"}
                disabled={driveEndsAt !== null}
                onClick={() => {
                  setDriveNote("");
                  setSecondsLeft(TEST_DRIVE_SECONDS);
                  setDriveEndsAt(Date.now() + TEST_DRIVE_SECONDS * 1000);
                  onActionClose();
                }}
              />
            </ul>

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
