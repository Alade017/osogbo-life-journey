import { useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import { Box3, Vector3 } from "three";
import {
  TRIP_VEHICLE_MODELS,
  sampleRoute,
  type TripPoint,
  type TripVehicleMode,
} from "@/game/transport-trip";

/**
 * A GLB vehicle driven along a route during an animated trip. The model is scaled to its target
 * length and centred on its footprint, so source file units do not matter. `progress` runs 0 to 1
 * along `route`; the parent owns the timing.
 */
export function TransportTripVehicle({
  mode,
  route,
  progress,
}: {
  mode: TripVehicleMode;
  route: readonly TripPoint[];
  progress: number;
}) {
  const { path, length } = TRIP_VEHICLE_MODELS[mode];
  const { scene } = useGLTF(path);

  const fitted = useMemo(() => {
    const clone = scene.clone(true);
    const box = new Box3().setFromObject(clone);
    const size = box.getSize(new Vector3());
    const centre = box.getCenter(new Vector3());
    const longest = Math.max(size.x, size.z) || 1;
    const scale = length / longest;
    // The model's long axis is taken as its forward direction. If that is x, turn it to face z.
    const forwardOffset = size.x > size.z ? Math.PI / 2 : 0;
    return {
      clone,
      scale,
      forwardOffset,
      offset: [-centre.x * scale, -box.min.y * scale, -centre.z * scale] as const,
    };
  }, [scene, length]);

  const sample = sampleRoute(route, progress);

  return (
    <group position={[sample.x, 0, sample.z]} rotation={[0, sample.yaw + fitted.forwardOffset, 0]}>
      <group position={fitted.offset} scale={fitted.scale}>
        <primitive object={fitted.clone} />
      </group>
    </group>
  );
}
