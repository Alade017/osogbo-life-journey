import { Component, Suspense, lazy, useEffect, type ReactNode } from "react";
import type { HouseRoomRendererProps } from "./house-room-contract";
import { WorldLoadingIndicator } from "@/components/game/WorldLoadingIndicator";

const R3FRoom = lazy(() =>
  import("./HouseRoom3D").then((module) => ({ default: module.HouseRoom3D })),
);

class RendererBoundary extends Component<
  { children: ReactNode; fallback: ReactNode; resetKey: string },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    console.error(
      "House 3D room failed and was replaced by the controls:",
      error,
      info.componentStack,
    );
  }
  override componentDidUpdate(previous: Readonly<{ resetKey: string }>) {
    if (previous.resetKey !== this.props.resetKey && this.state.failed)
      this.setState({ failed: false });
  }
  override render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function RoomControls(props: HouseRoomRendererProps & { inputBlocked: boolean }) {
  const notify = props.onSceneAvailability;
  useEffect(() => notify?.(false), [notify]);
  return (
    <div
      className="house-3d-scene house-renderer-unavailable"
      role="region"
      aria-label="Room controls"
    >
      <p role="status">Your 3D room is unavailable. You can still select your items here.</p>
      {props.showCharacter !== false && props.characterName && (
        <p className="house-room-character-fallback">
          {props.characterName}
          {props.activityLabel ? ` · ${props.activityLabel}` : ""}
        </p>
      )}
      {props.placements.map((placement) => (
        <button
          key={placement.id}
          type="button"
          disabled={props.inputBlocked}
          onClick={() => props.onSelectPlacement(placement)}
        >
          {placement.item_id.replaceAll("-", " ")}
        </button>
      ))}
      {props.editMode &&
        props.slots
          .filter(
            (slot) =>
              !props.placements.some((placement) => placement.slot === slot.id) &&
              (!props.movingPlacement ||
                (slot.slot_type === props.movingPlacement.slot_type &&
                  slot.id !== props.movingPlacement.slot)),
          )
          .map((slot) => (
            <button
              key={slot.id}
              type="button"
              disabled={props.inputBlocked || !props.moveEnabled}
              onClick={() =>
                props.movingPlacement
                  ? props.onMove(props.movingPlacement, slot)
                  : props.onSelectSlot(slot)
              }
            >
              {props.movingPlacement ? "Move to" : "Place in"} {slot.slot_type} slot
            </button>
          ))}
    </div>
  );
}

export function HouseRoomRenderer({
  inputBlocked = false,
  placementTapBlocked = false,
  ...props
}: HouseRoomRendererProps & { inputBlocked?: boolean; placementTapBlocked?: boolean }) {
  return (
    <Suspense
      fallback={
        <WorldLoadingIndicator
          presentation="screen"
          visual="house"
          title="Loading the house"
          detail="Preparing the room…"
        />
      }
    >
      <RendererBoundary
        resetKey={`r3f:${props.houseTypeId}`}
        fallback={<RoomControls {...props} inputBlocked={inputBlocked} />}
      >
        <R3FRoom {...props} inputBlocked={inputBlocked} placementTapBlocked={placementTapBlocked} />
      </RendererBoundary>
    </Suspense>
  );
}
