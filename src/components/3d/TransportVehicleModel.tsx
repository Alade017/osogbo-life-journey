import { Suspense, useEffect, useMemo, type ReactNode } from "react";
import { useAnimations, useGLTF } from "@react-three/drei";
import { Box3, LoopOnce, Vector3 } from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { VenueSceneBoundary } from "@/components/game/VenueSceneBoundary";
import { DRACO_PATH } from "@/types/models";
import {
  discoverTransportVehicle,
  TRANSPORT_VEHICLE_ASSETS,
  type TransportVehicleKind,
} from "@/game/transport-vehicle-assets";

type Props = {
  kind: TransportVehicleKind;
  rolling?: boolean;
  /** Wheel-cycle playback multiplier, supplied by the movement controller. */
  rollRate?: number;
  /** Signed steering pose: -1 left, 0 straight, 1 right. */
  steering?: number;
  fallback?: ReactNode;
  onError?: () => void;
};

function LoadedVehicle({
  kind,
  rolling = false,
  rollRate = 1,
  steering = 0,
}: Props) {
  const gltf = useGLTF(TRANSPORT_VEHICLE_ASSETS[kind], DRACO_PATH);
  const object = useMemo(() => clone(gltf.scene), [gltf.scene]);
  const asset = useMemo(
    () => discoverTransportVehicle(object, gltf.animations),
    [object, gltf.animations],
  );
  const groundOffset = useMemo(() => {
    const box = new Box3().setFromObject(object);
    if (box.isEmpty() || !box.getSize(new Vector3()).toArray().every(Number.isFinite)) {
      throw new Error("Invalid transport model bounds");
    }
    return -box.min.y;
  }, [object]);
  const { actions, mixer } = useAnimations(gltf.animations, object);

  useEffect(() => {
    const action = actions.wheel_roll_cycle;
    if (!action) return;
    action.play();
    return () => {
      action.stop();
    };
  }, [actions]);

  useEffect(() => {
    const action = actions.wheel_roll_cycle;
    if (action) action.timeScale = rolling && Number.isFinite(rollRate) ? rollRate : 0;
  }, [actions, rolling, rollRate]);

  useEffect(() => {
    const value = Number.isFinite(steering) ? Math.max(-1, Math.min(1, steering)) : 0;
    const left = actions.steer_left;
    const right = actions.steer_right;
    left?.stop();
    right?.stop();
    const action = value < 0 ? left : right;
    const clip = asset.clips.get(value < 0 ? "steer_left" : "steer_right");
    if (!action || !clip || value === 0) return;
    action.reset().setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    action.paused = true;
    action.time = Math.abs(value) * clip.duration;
    mixer.update(0);
    return () => {
      action.stop();
    };
  }, [actions, asset, mixer, steering]);

  return (
    <group position-y={groundOffset} dispose={null}>
      <primitive object={object} dispose={null} />
    </group>
  );
}

export function TransportVehicleModel(props: Props) {
  return (
    <VenueSceneBoundary
      resetKey={props.kind}
      fallback={props.fallback}
      onError={() => props.onError?.()}
    >
      <Suspense fallback={props.fallback ?? null}>
        <LoadedVehicle key={props.kind} {...props} />
      </Suspense>
    </VenueSceneBoundary>
  );
}
