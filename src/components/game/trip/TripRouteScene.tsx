import type { ReactNode } from "react";
import { WorldCanvas } from "@/components/3d/WorldCanvas";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { WorldSceneReady } from "@/components/3d/WorldSceneReady";
import { TransportTripVehicle } from "@/components/3d/TransportTripVehicle";
import { WorldCamera, WorldLighting } from "@/components/3d/WorldScene";
import { WORLD_PALETTE } from "@/components/3d/world-theme";
import {
  sampleRoute,
  seatWorldPosition,
  tripUsesVehicle,
  vehicleSeats,
  type TripPoint,
} from "@/game/transport-trip";
import { tripDriveProgress, type TripState } from "@/game/trip-state";
import type { TravelMode } from "@/lib/transport-service";

/** Straight road from the origin stop to the destination stop, in scene metres. */
const TRIP_ROUTE: readonly TripPoint[] = [
  [-30, 0],
  [30, 0],
];
const ROAD_HALF_WIDTH = 3;
const STOP_PASSENGER_SPACING = 1.4;
const noop = () => {};

type Pose = { x: number; z: number; yaw: number };
type Placed = {
  key: string;
  label: string;
  position: TripPoint;
  yaw: number;
  animation: "walk" | "idle";
};

/**
 * Plays an animated trip. The player and NPC passengers wait at the stop, board, ride seated in the
 * vehicle with a driver, then step out at the destination. Walking trips move the player along the
 * route. The parent owns the trip state and timing; this scene draws the state it is given.
 */
export function TripRouteScene({
  state,
  onReady,
  renderCharacter,
}: {
  state: TripState;
  onReady?: () => void;
  /** Draws the player's avatar at a position and facing. The parent supplies the avatar. */
  renderCharacter: (props: {
    position: [number, number, number];
    yaw: number;
    animation: "walk" | "idle";
    running: boolean;
  }) => ReactNode;
}) {
  const mode: TravelMode = state.mode ?? "walking";
  const vehicleMode = tripUsesVehicle(mode);
  const progress = tripDriveProgress(state);
  const driving = state.phase === "driving";
  const arrived = state.phase === "arriving" || state.phase === "done";
  const start = TRIP_ROUTE[0]!;
  const end = TRIP_ROUTE[TRIP_ROUTE.length - 1]!;

  // The vehicle waits at the start stop, drives the route, then waits at the end stop.
  const vehiclePose: Pose = sampleRoute(TRIP_ROUTE, driving ? progress : arrived ? 1 : 0);
  const onVehicle = vehicleMode && (driving || arrived);

  const characters = placeCharacters({
    mode,
    phase: state.phase,
    vehiclePose,
    walkPose: sampleRoute(TRIP_ROUTE, driving ? progress : arrived ? 1 : 0),
    stopStart: start,
    stopEnd: end,
    npcPassengers: state.npcPassengers,
  });

  return (
    <WorldCanvas frameloop="demand" shadows="percentage" dpr={[1, 1.25]} aria-label="Trip route">
      <WorldCamera
        width={62}
        depth={12}
        stage
        target={[0, 1, 0]}
        zoom={1}
        polarAngle={1.05}
        distanceScale={1}
        follow={onVehicle ? [vehiclePose.x, 1, vehiclePose.z] : undefined}
        // Chase camera: while the vehicle drives, the view swings round behind its heading.
        autoAlign={driving}
        travelling={driving}
        travelYaw={vehiclePose.yaw}
      />
      <WorldLighting size={80} />
      <group name="trip-road">
        <mesh position={[0, -0.05, 0]} receiveShadow>
          <boxGeometry args={[70, 0.1, ROAD_HALF_WIDTH * 2]} />
          <meshStandardMaterial color="#4a4d50" />
        </mesh>
        {/* Route line along the road, as in the reference: a blue ribbon from start to end. */}
        <mesh position={[(start[0] + end[0]) / 2, 0.02, (start[1] + end[1]) / 2]}>
          <boxGeometry args={[Math.abs(end[0] - start[0]), 0.04, 1.1]} />
          <meshStandardMaterial color="#3b82f6" transparent opacity={0.85} />
        </mesh>
        {[start, end].map(([x, z]) => (
          <mesh key={`${x}-${z}`} position={[x, 0.3, z]}>
            <boxGeometry args={[0.4, 0.6, 0.4]} />
            <meshStandardMaterial color={WORLD_PALETTE.roadMarking} />
          </mesh>
        ))}
      </group>
      {vehicleMode && state.phase !== "idle" && (
        <TransportTripVehicle
          mode={mode}
          route={TRIP_ROUTE}
          progress={driving ? progress : arrived ? 1 : 0}
        />
      )}
      {state.phase !== "idle" &&
        characters.map((character) =>
          character.key === "player" ? (
            <group key="player">
              {renderCharacter({
                position: [character.position[0], 0.06, character.position[1]],
                yaw: character.yaw,
                animation: character.animation,
                running: false,
              })}
            </group>
          ) : (
            <WorldCharacter
              key={character.key}
              name={character.label}
              gender="nonbinary"
              position={[character.position[0], 0.06, character.position[1]]}
              yaw={character.yaw}
              animation={character.animation}
            />
          ),
        )}
      <WorldSceneReady onReady={onReady ?? noop} />
    </WorldCanvas>
  );
}

/**
 * Where everyone is in each phase. Before the drive, the player and NPC passengers wait at the
 * stop; once driving, they sit in their seats; after arrival, they stand at the destination stop.
 * Walking trips have no seats, so the player walks the route.
 */
function placeCharacters({
  mode,
  phase,
  vehiclePose,
  walkPose,
  stopStart,
  stopEnd,
  npcPassengers,
}: {
  mode: TravelMode;
  phase: TripState["phase"];
  vehiclePose: Pose;
  walkPose: Pose;
  stopStart: TripPoint;
  stopEnd: TripPoint;
  npcPassengers: number;
}): Array<Placed> {
  const driving = phase === "driving";
  const arrived = phase === "arriving" || phase === "done";

  if (!tripUsesVehicle(mode)) {
    // Walking: the player moves along the route; no vehicle, no NPCs.
    return [
      {
        key: "player",
        label: "You",
        position: [walkPose.x, walkPose.z],
        yaw: walkPose.yaw,
        animation: driving ? "walk" : "idle",
      },
    ];
  }

  const seats = vehicleSeats(mode);
  const seated = (point: TripPoint, yaw: number) => ({
    position: point,
    yaw,
    animation: "idle" as const,
  });
  const stop = (index: number, base: TripPoint) => {
    const offset = (index - 1) * STOP_PASSENGER_SPACING;
    return [base[0] + offset, base[1] + 2.2] as TripPoint;
  };

  if (driving) {
    const passengerSeats = seats.passengers;
    // The player takes the first seat; a car has no passenger seats, so the player drives.
    const playerSeat = passengerSeats[0] ?? seats.driver;
    const placed: Placed[] = [
      {
        key: "driver",
        label: "Driver",
        ...seated(seatWorldPosition(vehiclePose, seats.driver), vehiclePose.yaw),
      },
      {
        key: "player",
        label: "You",
        ...seated(seatWorldPosition(vehiclePose, playerSeat), vehiclePose.yaw),
      },
    ];
    for (let index = 1; index <= npcPassengers && index < passengerSeats.length; index++) {
      placed.push({
        key: `npc-${index}`,
        label: "Passenger",
        ...seated(seatWorldPosition(vehiclePose, passengerSeats[index]!), vehiclePose.yaw),
      });
    }
    if (mode === "car") placed.shift(); // the player is the driver of a car; no separate driver
    return placed;
  }

  const base = arrived ? stopEnd : stopStart;
  // The driver is already in the vehicle at the stop; only the passengers wait outside it.
  const waiting: Placed[] = [];
  if (mode !== "car") {
    waiting.push({
      key: "driver",
      label: "Driver",
      ...seated(seatWorldPosition(vehiclePose, seats.driver), vehiclePose.yaw),
    });
  }
  waiting.push({ key: "player", label: "You", position: stop(0, base), yaw: 0, animation: "idle" });
  for (let index = 1; index <= npcPassengers; index++) {
    waiting.push({
      key: `npc-${index}`,
      label: "Passenger",
      position: stop(index, base),
      yaw: 0,
      animation: "idle",
    });
  }
  return waiting;
}
