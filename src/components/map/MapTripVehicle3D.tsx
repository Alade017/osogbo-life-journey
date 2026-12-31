import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { TransportTripVehicle } from "@/components/3d/TransportTripVehicle";
import { WorldCharacter } from "@/components/3d/WorldCharacter";
import { sampleRoute, type TripPoint, type TripVehicleMode } from "@/game/transport-trip";
import { mapTripProgress, type MapTripLeg } from "@/game/map-trip";

/** How often the camera target is pushed up to the map, in milliseconds. */
const CAMERA_PUSH_MS = 100;

/**
 * The character travelling across the town map: a GLB vehicle for keke, okada, danfo and car, or
 * the character walking the road. The clock comes from the trip's start time, so the animation
 * keeps its place if the map re-renders. `onPoint` reports the position for the camera to follow.
 */
export function MapTripVehicle3D({
  trip,
  onPoint,
}: {
  trip: MapTripLeg;
  onPoint: (point: [number, number, number]) => void;
}) {
  const [progress, setProgress] = useState(() => mapTripProgress(trip, Date.now()));
  const lastPush = useRef(0);

  useFrame(({ invalidate }) => {
    const now = Date.now();
    const next = mapTripProgress(trip, now);
    setProgress(next);
    if (now - lastPush.current >= CAMERA_PUSH_MS || next >= 1) {
      lastPush.current = now;
      const sample = sampleRoute(trip.route, next);
      onPoint([sample.x, 0, sample.z]);
    }
    if (next < 1) invalidate();
  });

  const sample = sampleRoute(trip.route, progress);
  const walking = trip.mode === "walking";
  const moving = progress < 1;

  return (
    <>
      {!walking && (
        <TransportTripVehicle
          mode={trip.mode as TripVehicleMode}
          route={trip.route as readonly TripPoint[]}
          progress={progress}
        />
      )}
      <WorldCharacter
        name="You"
        gender={trip.gender}
        appearance={trip.appearance}
        position={[sample.x, 0.06, sample.z]}
        yaw={sample.yaw}
        animation={walking && moving ? "walk" : "idle"}
      />
    </>
  );
}
